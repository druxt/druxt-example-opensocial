<?php

declare(strict_types=1);

namespace Drupal\opensocial_demo\EventSubscriber;

use Drupal\social_node\Event\NodeQueryAccessEvent;
use Drupal\social_node\Event\SocialNodeEvents;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * Lists what is for a group's members to a site manager who may read it.
 *
 * Open Social lists a group's own topics and events to its members, and to who
 * may do anything to all content. The managers of this demo read and change
 * nothing, so they are asked for the permission each page asks for.
 */
final class GroupContentQuery implements EventSubscriberInterface {

  /**
   * {@inheritdoc}
   */
  public static function getSubscribedEvents(): array {
    return [SocialNodeEvents::NODE_QUERY_ACCESS_ALTER => 'alter'];
  }

  /**
   * Adds a group's content to what the query may return.
   */
  public function alter(NodeQueryAccessEvent $event): void {
    $types = array_filter(
      ['event', 'topic'],
      static fn (string $type): bool => $event->account()
        ->hasPermission("view node.$type.field_content_visibility:group content"),
    );
    if (!$types) {
      return;
    }
    $nodes = $event->ensureNodeDataTable();
    $visibility = $event->ensureNodeFieldTableJoin('field_content_visibility');
    $event->getConditions()->condition(
      $event->query()->andConditionGroup()
        ->condition("$nodes.type", array_values($types), 'IN')
        ->condition("$visibility.field_content_visibility_value", 'group'),
    );
  }

}
