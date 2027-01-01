<?php

/**
 * @file
 * Tests what cannot be seen from outside Drupal: vendor/bin/drush php:script.
 *
 * It is `drush php:script /path/to/drupal/tests/inside.php`, and it fails with
 * an exit code. It changes nothing.
 */

declare(strict_types=1);

use Drupal\opensocial_guests\Guests;
use Drupal\opensocial_guests\Likes;
use Drupal\opensocial_guests\Membership;
use Drupal\opensocial_guests\Names;
use Drupal\opensocial_guests\Spaces;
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
    ['event_enrollment', ['type' => 'event_enrollment', 'field_event' => 1, 'field_account' => $person->id(), 'user_id' => $person->id()]],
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

// What a guest's click, comment and post do to what Drupal keeps for everyone.
[$member, $guest] = $people;
$space = \Drupal::service(Spaces::class);
$as = static function ($person, callable $does): mixed {
  \Drupal::service('account_switcher')->switchTo($person);
  drupal_static_reset();
  \Drupal::service('cache.group_memberships_memory')->deleteAll();
  try {
    return $does();
  }
  finally {
    \Drupal::service('account_switcher')->switchBack();
  }
};
$click = static fn (callable $does) => $as($guest, static fn () => \Drupal::service(Guests::class)->click($does));
$topic = $storage->getStorage('node')->load(3);
$group = $storage->getStorage('group')->load(1);
$likes = static fn ($person): int => $as($person, static fn (): int => like_and_dislike_get_votes($topic)[0]);
$kept = static fn (): array => $database->query('SELECT * FROM {votingapi_result} ORDER BY id')->fetchAll(\PDO::FETCH_ASSOC);
$transaction = $database->startTransaction();
// What the other tests had this guest do is not in the way.
$database->delete('flood')->execute();
$click(static fn () => \Drupal::service(Likes::class)->set($topic, FALSE));
$click(static fn () => \Drupal::service(Membership::class)->set($group, FALSE));

$before = $kept();
// The guest's space may have likes from before.
$seen = $likes($member);
$guest_saw = $likes($guest);
$click(static fn () => \Drupal::service(Likes::class)->set($topic, TRUE));
$check($kept() === $before, 'a like of a guest leaves the numbers that Drupal keeps, and their IDs');
$check($likes($guest) === $guest_saw + 1 && $likes($member) === $seen, 'a like of a guest is counted for the guest alone');
$check((string) $database->query("SELECT vote_source FROM {votingapi_vote} ORDER BY id DESC LIMIT 1")->fetchField() === '', 'a like of a guest has no address');
\Drupal::service('plugin.manager.votingapi.resultfunction')->recalculateResults('node', 3, 'like');
$check($likes($member) === $seen, 'the numbers that Drupal works out again have no guest in them');
$click(static fn () => \Drupal::service(Likes::class)->set($topic, FALSE));
$check($likes($guest) === $guest_saw && $guest_saw >= $seen, 'a like that is taken back is gone');

$may = static fn ($person): array => $as($person, static fn (): array => array_keys(array_filter(
  \Drupal::service('group.permissions')->getPermissionsByGroupType($group->getGroupType()),
  static fn ($permission, string $name): bool => $group->hasPermission($name, $person),
  ARRAY_FILTER_USE_BOTH,
)));
$counts = static fn ($person): array => $as($person, static fn (): array => [
  \Drupal::service('social_group.group_statistics')->getGroupMemberCount($group),
  count($group->getMembers()),
  count($group->getRelationships('group_membership')),
  count($storage->getStorage('group_content')->loadByEntity($guest)),
  count($storage->getStorage('group_content')->loadByPluginId('group_membership')),
]);
$could = $may($guest);
$had = $counts($member);
$hash = static fn (): string => $as($guest, static fn (): string => \Drupal::service('cache_context.user.group_permissions')->getContext());
$old_hash = $hash();
$click(static fn () => \Drupal::service(Membership::class)->set($group, TRUE));
$check($counts($member) === $had, 'the members of a group have no guest, for a member');
$check($as($member, static fn () => $group->getMember($guest)) === FALSE, 'nobody else finds that a guest is a member');
// The guest asks after the member, and the member again after the guest.
$check($counts($guest) === [$had[0] + 1, $had[1] + 1, $had[2] + 1, $had[3] + 1, $had[4] + 1], 'the members of a group have the guest, for the guest');
$check($as($member, static fn () => $group->getMember($guest)) === FALSE && $counts($member) === $had, 'what the guest asked is not kept for a member');
$check($hash() !== $old_hash, 'what Drupal keeps by permissions of a group changes as a guest joins');
$gained = array_values(array_diff($may($guest), $could));
sort($gained);
$check($gained === [
  'add post entities in group',
  'create group_node:event entity',
  'create group_node:topic entity',
  'delete own group_node:event entity',
  'delete own group_node:topic entity',
  'edit own comments',
  'enroll to events in groups',
  'leave group',
  'post comments',
  'update own group_membership relationship',
  'view group stream page',
  'view group_membership relationship',
], 'a guest who joins may do what a member may, and not: ' . implode(', ', $gained));
$click(static fn () => \Drupal::service(Membership::class)->set($group, FALSE));
$check($may($guest) === $could && $hash() === $old_hash, 'a guest who leaves may do what they could before');
$check($counts($guest) === $had, 'a guest who leaves is not a member');

// The cron makes the lines of Drupal's streams, and says who is told of them.
$lines = static fn (): array => $database->query("SELECT a.id, d.field_activity_destinations_value FROM {activity} a
  LEFT JOIN {activity__field_activity_destinations} d ON d.entity_id = a.id
  WHERE NOT EXISTS (SELECT 1 FROM {opensocial_guests_mark} m WHERE m.entity_type = 'activity' AND m.entity_id = a.id)
  ORDER BY 1, 2")->fetchAll(\PDO::FETCH_NUM);
$told = static fn (): array => $database->query('SELECT uid, COUNT(*) FROM {activity_notification_status} GROUP BY uid')->fetchAllKeyed();
$work = static function (): void {
  // One makes work for the other.
  foreach (['activity_logger_message', 'activity_creator_logger', 'activity_creator_activities', 'activity_logger_message', 'activity_creator_logger'] as $name) {
    $queue = \Drupal::queue($name);
    $worker = \Drupal::service('plugin.manager.queue_worker')->createInstance($name);
    while ($item = $queue->claimItem()) {
      $worker->processItem($item->data);
      $queue->deleteItem($item);
    }
  }
};
$work();
[$had_lines, $had_told] = [$lines(), $told()];
$as($guest, static function () use ($storage, $guest): void {
  foreach ([1, 2, 3] as $number) {
    $storage->getStorage('comment')->create([
      'comment_type' => 'comment',
      'entity_type' => 'node',
      'entity_id' => 3,
      'field_name' => 'field_topic_comments',
      'field_comment_body' => ['value' => "Number $number", 'format' => 'basic_html'],
      'uid' => $guest->id(),
      'status' => 1,
    ])->save();
  }
  $storage->getStorage('post')->create(['type' => 'post', 'field_post' => 'Hello', 'field_visibility' => 2, 'user_id' => $guest->id()])->save();
});
$click(static fn () => \Drupal::service(Likes::class)->set($topic, TRUE));
$click(static fn () => \Drupal::service(Membership::class)->set($group, TRUE));
$marks = static fn (): int => (int) $database->query("SELECT COUNT(*) FROM {opensocial_guests_mark} WHERE entity_type = 'activity'")->fetchField();
$had_marks = $marks();
$work();
$check($marks() > $had_marks, 'the cron makes lines of what a guest did, for their space');
$check($lines() === $had_lines, 'the cron leaves everyone’s lines as they are');
$check(array_diff_assoc($told(), $had_told) === [] || array_diff(array_keys(array_diff_assoc($told(), $had_told)), $space->guests($space->readBy($guest))) === [], 'nobody outside the space is told of what a guest did');

// Another space has the topic with the number of a post, which is no matter to
// who likes the post.
$other = $storage->getStorage('node')->load(5);
$post = $storage->getStorage('post')->load(5);
$space->within(PHP_INT_MAX >> 32, static fn () => $space->add($other));
$click(static fn () => \Drupal::service(Likes::class)->set($post, TRUE));
$check($as($guest, static fn () => \Drupal::service(Likes::class)->on($post)['mine']), 'a like is in the space of who likes, whatever has the same number');
$space->remove($other);
$transaction->rollBack();

// Drupal leaves this cache alone in a transaction, so it is asked after it.
$lists = \Drupal::service('cache.group_memberships_chained');
$as($member, static fn () => $lists->set('guests_test', 'members', tags: ['guests_test']));
$check($as($member, static fn () => $lists->get('guests_test'))->data === 'members', 'lists of members are kept');
$check($as($guest, static fn () => $lists->get('guests_test')) === FALSE, 'lists of members are kept for each space');
\Drupal::service('cache_tags.invalidator')->invalidateTags(['guests_test']);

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

// For tests/prove: a fault that ends this before here is not one it found.
echo "Every check ran.\n";
if ($failed) {
  throw new \RuntimeException("$failed checks failed.");
}
echo "Everything inside Drupal holds.\n";
