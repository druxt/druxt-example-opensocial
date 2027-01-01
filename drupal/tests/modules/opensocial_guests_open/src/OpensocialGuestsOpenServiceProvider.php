<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests_open;

use Drupal\activity_creator\ActivityFactory;
use Drupal\comment\CommentStatistics;
use Drupal\Core\Cache\BackendChain;
use Drupal\Core\Cache\VariationCacheFactory;
use Drupal\Core\DependencyInjection\ContainerBuilder;
use Drupal\Core\DependencyInjection\ServiceProviderBase;
use Drupal\Core\ParamConverter\ParamConverterManager;
use Drupal\votingapi\VoteResultFunctionManager;

/**
 * Puts Drupal's own classes back.
 */
final class OpensocialGuestsOpenServiceProvider extends ServiceProviderBase {

  /**
   * {@inheritdoc}
   */
  public function alter(ContainerBuilder $container): void {
    foreach ([
      'activity_creator.activity_factory' => ActivityFactory::class,
      'cache.group_memberships_chained' => BackendChain::class,
      'comment.statistics' => CommentStatistics::class,
      'paramconverter_manager' => ParamConverterManager::class,
      'plugin.manager.votingapi.resultfunction' => VoteResultFunctionManager::class,
      'variation_cache_factory' => VariationCacheFactory::class,
    ] as $service => $class) {
      $definition = $container->getDefinition($service)->setClass($class);
      $definition->removeMethodCall('setSpaces')->removeMethodCall('setGuests');
    }
  }

}
