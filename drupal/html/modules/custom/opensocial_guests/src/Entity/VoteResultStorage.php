<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Entity;

use Drupal\Core\Entity\EntityTypeInterface;
use Drupal\opensocial_guests\Likes;
use Drupal\opensocial_guests\Spaces;
use Drupal\votingapi\VoteResultStorage as VotingResultStorage;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Counts the likes a guest sees as they are read.
 *
 * What Drupal keeps is the number for everyone, which has no guest's like in it.
 * A guest sees that number with the likes of their own space.
 */
final class VoteResultStorage extends VotingResultStorage {

  /**
   * What knows the spaces.
   */
  private Spaces $spaces;

  /**
   * What counts the likes.
   */
  private Likes $likes;

  /**
   * {@inheritdoc}
   */
  public static function createInstance(ContainerInterface $container, EntityTypeInterface $entity_type) {
    $instance = parent::createInstance($container, $entity_type);
    $instance->spaces = $container->get(Spaces::class);
    $instance->likes = $container->get(Likes::class);
    return $instance;
  }

  /**
   * {@inheritdoc}
   */
  public function getEntityResults($entity_type_id, $entity_id, $vote_type, $function) {
    if (!$this->spaces->isGuest() || $vote_type !== 'like' || $function !== 'vote_sum') {
      return parent::getEntityResults($entity_type_id, $entity_id, $vote_type, $function);
    }
    $count = $this->likes->count($entity_type_id, (int) $entity_id);
    return $count ? [
      $this->create([
        'entity_type' => $entity_type_id,
        'entity_id' => $entity_id,
        'type' => $vote_type,
        'function' => $function,
        'value' => $count,
      ]),
    ] : [];
  }

}
