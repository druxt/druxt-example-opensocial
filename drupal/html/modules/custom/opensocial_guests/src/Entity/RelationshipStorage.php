<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Entity;

use Drupal\Core\Entity\EntityTypeInterface;
use Drupal\group\Entity\Storage\GroupRelationshipStorage;
use Drupal\opensocial_guests\Spaces;
use Symfony\Component\DependencyInjection\ContainerInterface;

/**
 * Loads no membership of a guest for who is not in their space.
 *
 * The Group module has lists and checks that ask the table itself, with no word
 * of who reads. All of them load what they found through here.
 */
final class RelationshipStorage extends GroupRelationshipStorage {

  /**
   * What knows the spaces.
   */
  private Spaces $spaces;

  /**
   * {@inheritdoc}
   */
  public static function createInstance(ContainerInterface $container, EntityTypeInterface $entity_type) {
    $instance = parent::createInstance($container, $entity_type);
    $instance->spaces = $container->get(Spaces::class);
    return $instance;
  }

  /**
   * {@inheritdoc}
   */
  public function loadMultiple(?array $ids = NULL) {
    return array_filter(parent::loadMultiple($ids), fn ($one): bool => !$this->spaces->hides($one));
  }

}
