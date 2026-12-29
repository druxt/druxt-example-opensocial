<?php

/**
 * @file
 * Tests what cannot be seen from outside Drupal: vendor/bin/drush php:script.
 *
 * It is `drush php:script /path/to/drupal/tests/inside.php`, and it fails with
 * an exit code. It changes nothing.
 */

declare(strict_types=1);

use Drupal\opensocial_guests\Names;
use Drupal\opensocial_guests\Text;

$failed = 0;
$check = static function (bool $holds, string $what) use (&$failed): void {
  if (!$holds) {
    $failed++;
    fwrite(STDERR, "FAILED: $what\n");
  }
};

$text = \Drupal::service(Text::class);
$fine = [
  // Ordinary words that have a refused one inside them.
  'Scunthorpe', 'Niger', 'Nigeria', 'Matsushita', 'retardant paint', 'swanky', 'shitake', 'Shiatsu',
  'We ride at 10.30, not at 11.', 'Bring tea.Then we talk', 'It costs $5 (or more)', 'Mr. Smith, e.g. the coach',
  'I am 5 feet tall', 'A cup of tea or 2?', 'Meet at the club.To the left', "It's on: today", 'fun, up & down',
  'Åse and José', '東京の集まり', 'Is 3 < 4?', 'dot the i', 'node.js', 'version 1.2.3', 'Hello :)', '0', '０',
];
foreach ($fine as $words) {
  $check($text->problemIn($words) === NULL, "\"$words\" is fine, but: " . $text->problemIn($words));
}
$refused = [
  'shit', 'SHIT', 'Shit!', 'sh1t', '$h1t', 'shiiit', 's.h.i.t', 's h i t', 'sh*t', 'f*ck', 'fuuuck', 'fucking', 'fvck',
  'ｆｕｃｋ', "fu\u{200B}ck", 'fück', 'wankers', 'a55hole',
];
foreach ($refused as $words) {
  $check($text->problemIn($words) === 'Choose other words.', "\"$words\" is refused");
}
$links = [
  'http://a.test', 'HTTPS://A.TEST', 'www.example.test', 'example.com', 'go to example.co.uk now', 'a@b', 'example.travel/x',
  'example [dot] com', 'example dot com', 'javascript:alert(1)', 'mailto:me', 'ｅｘａｍｐｌｅ．ｃｏｍ', "exam\u{200B}ple.com",
  '192.168.0.1', 'https : // a',
];
foreach ($links as $words) {
  $check($text->problemIn($words) === 'Leave out links and email addresses.', "\"$words\" is a link");
}
$check($text->problemIn('<p>One &amp; two</p><p>Three<br>four</p>', TRUE) === NULL, 'paragraphs are plain text');
$check($text->problemIn('<p>&lt;b&gt;</p>', TRUE) === NULL, 'a tag that is typed is text');
$check($text->problemIn('<p>exam<b>ple</b>.com</p>', TRUE) !== NULL, 'a tag is refused');
$check($text->problemIn('<p>example&#46;com</p>', TRUE) !== NULL, 'a coded link is a link');

// Every name there is, once each.
$names = [];
while (($name = Names::pick($names)) !== NULL) {
  $names[] = $name;
}
$check(count($names) >= 500 && count(array_unique($names)) === count($names), 'there are enough names, once each');
foreach ($names as $name) {
  $check($text->problemIn($name) === NULL, "the name $name can be written");
}

$database = \Drupal::database();

// A button of another module saves without asking who may create.
$storage = \Drupal::entityTypeManager();
$people = $storage->getStorage('user')->loadByProperties(['name' => 'chrishall']);
$guests = $database->query("SELECT entity_id FROM {opensocial_guests_mark} WHERE entity_type = 'user' ORDER BY entity_id DESC")->fetchCol();
$people = [...$people, ...$storage->getStorage('user')->loadMultiple(array_slice($guests, 0, 1))];
$check(count($people) === 2, 'there is a member and a guest to try it with: run the other tests first');
foreach ($people as $person) {
  \Drupal::service('account_switcher')->switchTo($person);
  $transaction = $database->startTransaction();
  foreach ([
    ['flagging', ['flag_id' => 'follow_content', 'entity_type' => 'node', 'entity_id' => 1, 'uid' => $person->id()]],
    ['vote', ['type' => 'like', 'entity_type' => 'node', 'entity_id' => 1, 'user_id' => $person->id()]],
    ['post', ['type' => 'post', 'field_post' => 'Hello', 'user_id' => $person->id()]],
  ] as [$type, $values]) {
    $saved = TRUE;
    try {
      $storage->getStorage($type)->create($values)->save();
    }
    catch (\Throwable $error) {
      $saved = !preg_match('/of this demo/', $error->getMessage());
    }
    $check(!$saved, "a $type is not saved for {$person->getAccountName()}");
  }
  $transaction->rollBack();
  \Drupal::service('account_switcher')->switchBack();
}

// Drupal makes this table when somebody first signs in.
$check(!$database->schema()->tableExists('sessions') || (int) $database->query("SELECT COUNT(*) FROM {sessions} WHERE hostname <> ''")->fetchField() === 0, 'sessions have no address');
$check((int) $database->query("SELECT COUNT(*) FROM {comment_field_data} WHERE hostname <> '' AND hostname IS NOT NULL AND cid IN (SELECT entity_id FROM {opensocial_guests_mark} WHERE entity_type = 'comment')")->fetchField() === 0, 'comments of guests have no address');
$logged = $database->schema()->tableExists('watchdog') ? (int) $database->query("SELECT COUNT(*) FROM {watchdog} WHERE hostname <> ''")->fetchField() : 0;
$check($logged === 0, 'the log has no address');
foreach ($database->query('SELECT seed, token FROM {opensocial_guests_space}') as $space) {
  $check($space->token !== $space->seed && preg_match('/^[0-9a-f]{64}$/', $space->token) === 1, 'invites are kept as hashes');
}

// An administrator answers a guest under a topic that everyone reads.
$numbers = static fn (): array => $database->query("SELECT cid, comment_count, last_comment_timestamp, last_comment_uid FROM {comment_entity_statistics} WHERE entity_type = 'node' AND entity_id = 3 AND field_name = 'field_topic_comments'")->fetchAssoc();
$say = static function ($person, array $values = []) use ($storage) {
  \Drupal::service('account_switcher')->switchTo($person);
  $comment = $storage->getStorage('comment')->create($values + [
    'comment_type' => 'comment',
    'entity_type' => 'node',
    'entity_id' => 3,
    'field_name' => 'field_topic_comments',
    'field_comment_body' => ['value' => '<p>Hello</p>', 'format' => 'basic_html'],
    'uid' => $person->id(),
    'status' => 1,
  ]);
  $comment->save();
  \Drupal::service('account_switcher')->switchBack();
  return $comment;
};
$admin = $storage->getStorage('user')->load(1);
$transaction = $database->startTransaction();
$had = $numbers();
$said = $say($people[1]);
$check($numbers() === $had, 'a comment of a guest is not in the number of them');
$answer = $say($admin, ['pid' => $said->id()]);
$check($numbers() === $had, 'an answer to a guest is not in the number of comments, whoever wrote it');
// With one that everyone reads, Drupal counts all of them again.
$shared = $say($admin);
$check((int) $numbers()['comment_count'] === (int) $had['comment_count'] + 1 && $numbers()['cid'] === $shared->id(), 'an answer to a guest is not counted later either: ' . json_encode([$had, $numbers()]));
$answer->save();
$check($numbers()['cid'] === $shared->id(), 'an answer to a guest is not the last comment when it changes');
// What saves many comments has Drupal count nothing until it is done.
$counts = \Drupal::state()->get('comment.maintain_entity_statistics');
\Drupal::state()->set('comment.maintain_entity_statistics', FALSE);
$database->update('comment_entity_statistics')->fields(['comment_count' => 99])->condition('entity_id', 3)->execute();
$shared->save();
$check((int) $numbers()['comment_count'] === 99, 'nothing is counted while Drupal is told not to');
\Drupal::state()->set('comment.maintain_entity_statistics', $counts);
$shared->delete();
$check($numbers() === $had, 'the numbers are as they were when a comment is gone: ' . json_encode([$had, $numbers()]));
$transaction->rollBack();

if ($failed) {
  throw new \RuntimeException("$failed checks failed.");
}
echo "Everything inside Drupal holds.\n";
