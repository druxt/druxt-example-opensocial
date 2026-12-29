<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Cache;

use Drupal\Core\Cache\CacheableMetadata;
use Drupal\Core\Cache\Context\CacheContextInterface;
use Drupal\opensocial_guests\Spaces;

/**
 * The cache context "guest_space": which space the reader is in.
 */
final class GuestSpace implements CacheContextInterface {

  public function __construct(private readonly Spaces $spaces) {}

  /**
   * {@inheritdoc}
   */
  public static function getLabel(): string {
    return 'Guest space';
  }

  /**
   * {@inheritdoc}
   */
  public function getContext(): string {
    return (string) ($this->spaces->readBy() ?? 'all');
  }

  /**
   * {@inheritdoc}
   */
  public function getCacheableMetadata(): CacheableMetadata {
    return new CacheableMetadata();
  }

}
