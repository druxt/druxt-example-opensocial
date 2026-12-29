<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\votingapi\VoteResultFunctionManager;

/**
 * Leaves guests out of the numbers of likes that Drupal keeps.
 *
 * Those are one number for every reader. With each like they are deleted and
 * made again, with new IDs, so even a like that is not counted would show.
 */
final class VoteResults extends VoteResultFunctionManager {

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
  public function recalculateResults($entity_type_id, $entity_id, $vote_type) {
    if (!$this->spaces->isGuest()) {
      $this->spaces->readAs(Spaces::SHARED, fn () => parent::recalculateResults($entity_type_id, $entity_id, $vote_type));
    }
  }

}
