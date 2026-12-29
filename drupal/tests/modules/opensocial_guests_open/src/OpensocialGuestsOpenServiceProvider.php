<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests_open;

use Drupal\comment\CommentStatistics;
use Drupal\Core\Cache\VariationCacheFactory;
use Drupal\Core\DependencyInjection\ContainerBuilder;
use Drupal\Core\DependencyInjection\ServiceProviderBase;
use Drupal\Core\ParamConverter\ParamConverterManager;

/**
 * Puts Drupal's own classes back.
 */
final class OpensocialGuestsOpenServiceProvider extends ServiceProviderBase {

  /**
   * {@inheritdoc}
   */
  public function alter(ContainerBuilder $container): void {
    foreach ([
      'comment.statistics' => CommentStatistics::class,
      'paramconverter_manager' => ParamConverterManager::class,
      'variation_cache_factory' => VariationCacheFactory::class,
    ] as $service => $class) {
      $definition = $container->getDefinition($service)->setClass($class);
      $definition->removeMethodCall('setSpaces')->removeMethodCall('setGuests');
    }
  }

}
