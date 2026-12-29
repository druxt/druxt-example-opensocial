<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Cache;

use Drupal\Core\Cache\BackendChain;
use Drupal\Core\Cache\Cache;
use Drupal\opensocial_guests\Spaces;

/**
 * Keeps the lists of members and memberships once for each space.
 *
 * The Group module keeps the members of a group for whoever asks, and works out
 * from the same lists what a member may do.
 */
final class Memberships extends BackendChain {

  /**
   * What knows the spaces.
   */
  private Spaces $spaces;

  /**
   * Sets what knows the spaces.
   */
  public function setSpaces(Spaces $spaces): void {
    $this->spaces = $spaces;
  }

  /**
   * {@inheritdoc}
   */
  public function get($cid, $allow_invalid = FALSE) {
    return parent::get($this->mine($cid), $allow_invalid);
  }

  /**
   * {@inheritdoc}
   */
  public function set($cid, $data, $expire = Cache::PERMANENT, array $tags = []) {
    parent::set($this->mine($cid), $data, $expire, $tags);
  }

  /**
   * {@inheritdoc}
   */
  public function getMultiple(&$cids, $allow_invalid = FALSE) {
    $found = [];
    foreach ($cids as $at => $cid) {
      if ($item = $this->get($cid, $allow_invalid)) {
        $found[$cid] = $item;
        unset($cids[$at]);
      }
    }
    return $found;
  }

  /**
   * {@inheritdoc}
   */
  public function setMultiple(array $items) {
    foreach ($items as $cid => $item) {
      $this->set($cid, $item['data'], $item['expire'] ?? Cache::PERMANENT, $item['tags'] ?? []);
    }
  }

  /**
   * The name of a list in the space of who reads.
   */
  private function mine(string $cid): string {
    return $cid . ':space[' . ($this->spaces->readBy() ?? 'all') . ']';
  }

}
