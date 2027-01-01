<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Session\AccountProxyInterface;

/**
 * The likes a reader sees, and a guest's own.
 */
final class Likes {

  public function __construct(
    private readonly EntityTypeManagerInterface $entityTypeManager,
    private readonly AccountProxyInterface $currentUser,
  ) {}

  /**
   * Likes something or takes the like back. It says how it should be after.
   */
  public function set(ContentEntityInterface $entity, bool $liked): void {
    $votes = $this->entityTypeManager->getStorage('vote');
    $mine = $votes->loadMultiple($this->find($entity->getEntityTypeId(), (int) $entity->id(), TRUE));
    if ($liked && !$mine) {
      $votes->create([
        'type' => 'like',
        'entity_type' => $entity->getEntityTypeId(),
        'entity_id' => $entity->id(),
        'value' => 1,
        'value_type' => 'points',
        'user_id' => $this->currentUser->id(),
        // Voting API keeps a hash of the address here, which can be guessed.
        'vote_source' => '',
      ])->save();
    }
    elseif (!$liked && $mine) {
      $votes->delete($mine);
    }
    else {
      return;
    }
    // Drupal's own page has the number in what it kept.
    $this->entityTypeManager->getViewBuilder($entity->getEntityTypeId())->resetCache([$entity]);
  }

  /**
   * How many likes of something the reader sees.
   */
  public function count(string $type, int $id): int {
    return count($this->find($type, $id));
  }

  /**
   * The likes of one thing, as the site shows them.
   */
  public function on(ContentEntityInterface $entity): array {
    $type = $entity->getEntityTypeId();
    $id = (int) $entity->id();
    return ['count' => $this->count($type, $id), 'mine' => (bool) $this->find($type, $id, TRUE)];
  }

  /**
   * The same for all that has any and that the reader may read, by UUID.
   */
  public function all(): array {
    $found = [];
    foreach ($this->entityTypeManager->getStorage('vote')->loadMultiple($this->find()) as $vote) {
      $type = $vote->getVotedEntityType();
      $id = $vote->getVotedEntityId();
      $likes = $found[$type][$id] ?? ['count' => 0, 'mine' => FALSE];
      $found[$type][$id] = [
        'count' => $likes['count'] + 1,
        'mine' => $likes['mine'] || (int) $vote->getOwnerId() === (int) $this->currentUser->id(),
      ];
    }
    $all = [];
    foreach ($found as $type => $likes) {
      foreach ($this->entityTypeManager->getStorage($type)->loadMultiple(array_keys($likes)) as $id => $entity) {
        if ($entity->access('view')) {
          $all[$entity->uuid()] = $likes[$id];
        }
      }
    }
    return $all;
  }

  /**
   * The IDs of the likes a reader sees, of one thing or of all.
   */
  private function find(?string $type = NULL, ?int $id = NULL, bool $mine = FALSE): array {
    $query = $this->entityTypeManager->getStorage('vote')->getQuery()
      ->accessCheck()
      ->condition('type', 'like');
    if ($type !== NULL) {
      $query->condition('entity_type', $type)->condition('entity_id', $id);
    }
    if ($mine) {
      $query->condition('user_id', $this->currentUser->id());
    }
    return $query->execute();
  }

}
