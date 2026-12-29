<?php

declare(strict_types=1);

namespace Drupal\opensocial_demo;

use Drupal\Core\DependencyInjection\ContainerBuilder;
use Drupal\Core\DependencyInjection\ServiceProviderBase;

/**
 * Has the router say which pages a reader may not open.
 *
 * Druxt 1.3.1 looks at a path again after Decoupled Router has refused it. It
 * then answers 500 for an entity the reader may not view, and 200 for a page of
 * Drupal's administration. The demo has no page that needs the second look.
 */
final class OpensocialDemoServiceProvider extends ServiceProviderBase {

  /**
   * {@inheritdoc}
   */
  public function alter(ContainerBuilder $container): void {
    if ($container->hasDefinition('druxt.wildcard_path_translator.subscriber')) {
      $container->removeDefinition('druxt.wildcard_path_translator.subscriber');
    }
  }

}
