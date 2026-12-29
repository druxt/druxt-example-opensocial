<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Cache;

use Drupal\Core\Cache\CacheableDependencyInterface;
use Drupal\Core\Cache\CacheableMetadata;
use Drupal\Core\Cache\VariationCache as CoreVariationCache;

/**
 * A cache in which the reader's space is a part of every key.
 */
final class VariationCache extends CoreVariationCache {

  /**
   * The same cacheability, with the space.
   */
  private static function bySpace(CacheableDependencyInterface $cacheability): CacheableMetadata {
    return CacheableMetadata::createFromObject($cacheability)->addCacheContexts(['guest_space']);
  }

  /**
   * {@inheritdoc}
   */
  public function get(array $keys, CacheableDependencyInterface $initial_cacheability) {
    return parent::get($keys, self::bySpace($initial_cacheability));
  }

  /**
   * {@inheritdoc}
   */
  public function getMultiple(array $items): array {
    foreach ($items as &$item) {
      $item[1] = self::bySpace($item[1]);
    }
    return parent::getMultiple($items);
  }

  /**
   * {@inheritdoc}
   */
  public function set(array $keys, $data, CacheableDependencyInterface $cacheability, CacheableDependencyInterface $initial_cacheability): void {
    parent::set($keys, $data, self::bySpace($cacheability), self::bySpace($initial_cacheability));
  }

  /**
   * {@inheritdoc}
   */
  public function delete(array $keys, CacheableDependencyInterface $initial_cacheability): void {
    parent::delete($keys, self::bySpace($initial_cacheability));
  }

  /**
   * {@inheritdoc}
   */
  public function invalidate(array $keys, CacheableDependencyInterface $initial_cacheability): void {
    parent::invalidate($keys, self::bySpace($initial_cacheability));
  }

}
