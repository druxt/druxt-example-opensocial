<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\Core\DependencyInjection\ContainerBuilder;
use Drupal\Core\DependencyInjection\ServiceProviderBase;
use Drupal\opensocial_guests\Cache\Memberships;
use Drupal\opensocial_guests\Cache\VariationCacheFactory;
use Drupal\opensocial_guests\Comment\CommentStatistics;
use Drupal\opensocial_guests\ParamConverter\ParamConverterManager;
use Drupal\opensocial_guests\Session\SessionHandler;
use Symfony\Component\DependencyInjection\Reference;

/**
 * Puts this module's own classes under seven of Drupal's services.
 */
final class OpensocialGuestsServiceProvider extends ServiceProviderBase {

  /**
   * {@inheritdoc}
   */
  public function alter(ContainerBuilder $container): void {
    $container->getDefinition('variation_cache_factory')->setClass(VariationCacheFactory::class);
    $container->getDefinition('session_handler.storage')->setClass(SessionHandler::class);
    foreach ([
      'activity_creator.activity_factory' => Activities::class,
      'cache.group_memberships_chained' => Memberships::class,
      'comment.statistics' => CommentStatistics::class,
      'plugin.manager.votingapi.resultfunction' => VoteResults::class,
    ] as $service => $class) {
      $container->getDefinition($service)
        ->setClass($class)
        ->addMethodCall('setSpaces', [new Reference(Spaces::class)]);
    }
    $container->getDefinition('paramconverter_manager')
      ->setClass(ParamConverterManager::class)
      ->addMethodCall('setGuests', [new Reference(Spaces::class), new Reference('entity_type.manager')]);
  }

}
