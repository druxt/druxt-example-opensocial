<?php

declare(strict_types=1);

namespace Drupal\opensocial_demo\Routing;

use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Routing\RouteBuildEvent;
use Drupal\Core\Routing\RoutingEvents;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * Closes the routes the demo has no use for.
 */
final class ClosedRoutes implements EventSubscriberInterface {

  public function __construct(private readonly ConfigFactoryInterface $config) {}

  /**
   * {@inheritdoc}
   */
  public static function getSubscribedEvents(): array {
    // Last, so a route another module adds is here too.
    return [RoutingEvents::ALTER => ['close', -10000]];
  }

  /**
   * Refuses the closed routes, and removes JSON:API's writes but for a few types.
   *
   * A closed route stays by name, since Drupal's own pages link to it.
   */
  public function close(RouteBuildEvent $event): void {
    $settings = $this->config->get('opensocial_demo.settings');
    $closed = $settings->get('closed') ?? [];
    $writes = [];
    foreach ($settings->get('writes') ?? [] as $type) {
      array_push($writes, "jsonapi.$type.collection.post", "jsonapi.$type.individual.patch", "jsonapi.$type.individual.delete");
    }
    $routes = $event->getRouteCollection();
    foreach ($routes->all() as $name => $route) {
      $write = str_starts_with($name, 'jsonapi.') && array_diff($route->getMethods() ?: ['ANY'], ['GET', 'HEAD']);
      if ($write && !in_array($name, $writes, TRUE)) {
        $routes->remove($name);
      }
      elseif (array_filter($closed, static fn (string $pattern): bool => fnmatch($pattern, $name))) {
        $route->setRequirement('_access', 'FALSE');
      }
    }
  }

}
