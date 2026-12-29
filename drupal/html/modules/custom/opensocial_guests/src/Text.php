<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\Component\Utility\Html;
use Drupal\Core\Config\ConfigFactoryInterface;

/**
 * Says what is wrong with a guest's words, if anything is.
 */
final class Text {

  /**
   * The endings that make an address, even with no path after it.
   *
   * An ending that is also a word, as in "club.to", is one only with a path, or
   * a sentence with no space after the one before it would be refused.
   */
  private const DOMAINS = 'com|net|org|info|biz|io|co|tv|ly|gg|app|dev|xyz|icu|ru|cn|uk|eu|de|fr|nl|au|nz|ca|br|jp|edu|gov|mil';

  /**
   * What stands for a letter in a disguised word.
   */
  private const DISGUISES = [
    'a' => 'a4@',
    'b' => 'b8',
    'c' => 'ck(',
    'e' => 'e3',
    'g' => 'g9',
    'i' => 'i1!|l',
    'l' => 'l1|',
    'o' => 'o0',
    's' => 's5$z',
    't' => 't7+',
    'u' => 'uv',
  ];

  public function __construct(private readonly ConfigFactoryInterface $config) {}

  /**
   * What is wrong with a text, in words for who wrote it.
   *
   * @param string $value
   *   The text, as it was sent.
   * @param bool $html
   *   Whether it is a formatted text. The site puts what a guest types in
   *   paragraphs, and those are all it may have.
   * @param bool $long
   *   Whether it may be longer than a line. A formatted text may.
   */
  public function problemIn(string $value, bool $html = FALSE, bool $long = FALSE): ?string {
    if ($html) {
      $value = preg_replace('#</?p>|<br ?/?>#i', "\n", $value);
      if (preg_match('/<[^\s\d<]/', $value)) {
        return 'Write plain text.';
      }
      $value = Html::decodeEntities($value);
    }
    $limits = $this->config->get('opensocial_guests.settings')->get('limits');
    $most = $limits[$html || $long ? 'text' : 'line'];
    if (mb_strlen(trim($value)) > $most) {
      return "Keep it under $most characters.";
    }
    // Letters of other widths and signs nobody sees hide a link or a word.
    $plain = mb_strtolower(preg_replace('/\p{Cf}+/u', '', (string) \Normalizer::normalize($value, \Normalizer::FORM_KC)));
    if ($value !== '' && $plain === '') {
      return 'Write plain text.';
    }
    if ($this->hasLink($plain)) {
      return 'Leave out links and email addresses.';
    }
    // Open Social puts a member's name where this is.
    if (preg_match('/\[\s*~/', $plain)) {
      return 'Write plain text.';
    }
    return $this->hasRefusedWord($plain) ? 'Choose other words.' : NULL;
  }

  /**
   * Whether there is an address in a text.
   */
  private function hasLink(string $text): bool {
    $domains = self::DOMAINS;
    return (bool) preg_match("#
      \\b[a-z][a-z0-9+.-]*\\s*:\\s*//
      | \\b(?:mailto|javascript|data|tel)\\s*:\\s*\\S
      | \\bwww\\s*\\.
      | [\\w.+-]+@[\\w-]+
      | [\\w-]\\.(?:$domains)(?![\\w-])
      | [\\w-]\\.[a-z]{2,}/\\S
      | \\w\\s*[\\[({]\\s*(?:dot|\\.)\\s*[\\])}]\\s*\\w
      | \\w\\s+dot\\s+(?:com|net|org|io)\\b
      | \\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b
    #xu", $text);
  }

  /**
   * Whether a refused word is in a text as a word of its own.
   */
  private function hasRefusedWord(string $text): bool {
    // Accents are apart from their letters here, and go.
    $text = preg_replace('/\p{Mn}+/u', '', \Normalizer::normalize($text, \Normalizer::FORM_D) ?: $text);
    foreach ($this->config->get('opensocial_guests.settings')->get('words') ?? [] as $word) {
      $letters = array_map(
        static fn (string $letter): string => '[' . preg_quote(self::DISGUISES[$letter] ?? $letter, '/') . ']+',
        str_split($word),
      );
      // One letter in the middle can be a sign that stands for none: "f*ck".
      $masked = [];
      foreach (array_slice($letters, 1, -1, TRUE) as $at => $letter) {
        $masked[] = implode('', array_replace($letters, [$at => '[*#_.\-]']));
      }
      $forms = [
        implode('', $letters),
        // Spelled out, with the same kind of sign or one space between all.
        implode('[._*\-]+', $letters),
        implode(' ', $letters),
        ...$masked,
      ];
      if (preg_match('/(?<![\p{L}\p{N}])(?:' . implode('|', $forms) . ')(?:s|es|ed|er|ers|ing|in|y|ty|head|face)?(?![\p{L}\p{N}])/u', $text)) {
        return TRUE;
      }
    }
    return FALSE;
  }

}
