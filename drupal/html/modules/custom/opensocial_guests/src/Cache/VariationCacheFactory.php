<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Cache;

use Drupal\Core\Cache\VariationCacheFactory as CoreVariationCacheFactory;

/**
 * Gives each space a cache of its own.
 *
 * Drupal keeps pages, parts of pages and JSON:API resources by what they say
 * they depend on. Code that forgets to say so would hand one space's answer to
 * another, so here everything depends on the space, whatever it says.
 */
final class VariationCacheFactory extends CoreVariationCacheFactory {

  /**
   * {@inheritdoc}
   */
  public function get($bin) {
    return $this->bins[$bin] ??= new VariationCache($this->requestStack, $this->cacheFactory->get($bin), $this->cacheContextsManager);
  }

}
