<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

/**
 * Names for guests: two words about neighbours and clubs.
 *
 * The second is always a thing and the first is always kind, so no pair of them
 * says anything about a person.
 */
final class Names {

  private const FIRST = [
    'Breezy',
    'Bright',
    'Calm',
    'Cheerful',
    'Cosy',
    'Dapper',
    'Early',
    'Friendly',
    'Gentle',
    'Golden',
    'Handy',
    'Happy',
    'Helpful',
    'Jolly',
    'Lively',
    'Lucky',
    'Merry',
    'Neighbourly',
    'Patient',
    'Quiet',
    'Sunny',
    'Thoughtful',
    'Tidy',
    'Welcoming',
  ];

  private const SECOND = [
    'Allotment',
    'Bandstand',
    'Barbecue',
    'Birdhouse',
    'Bookshelf',
    'Bunting',
    'Clubhouse',
    'Doorbell',
    'Footpath',
    'Greenhouse',
    'Hedge',
    'Kettle',
    'Lantern',
    'Letterbox',
    'Marquee',
    'Noticeboard',
    'Picnic',
    'Porch',
    'Potluck',
    'Raffle',
    'Scoreboard',
    'Scrapbook',
    'Teapot',
    'Toolbox',
    'Trophy',
    'Wheelbarrow',
    'Whistle',
    'Windmill',
  ];

  /**
   * A name nobody has, or nothing when they are all taken.
   *
   * @param string[] $taken
   *   The names there are.
   */
  public static function pick(array $taken): ?string {
    $names = [];
    foreach (self::FIRST as $first) {
      foreach (self::SECOND as $second) {
        $names[] = "$first $second";
      }
    }
    $free = array_values(array_diff($names, $taken));
    return $free ? $free[random_int(0, count($free) - 1)] : NULL;
  }

}
