<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests_open\Hook;

use Drupal\Core\Hook\Attribute\Hook;
use Drupal\Core\Hook\Attribute\RemoveHook;
use Drupal\opensocial_guests\Hook\Isolation;

/**
 * Takes away every hook that hides something, and leaves the marks.
 */
#[RemoveHook('entity_access', class: Isolation::class, method: 'access')]
#[RemoveHook('entity_field_access_alter', class: Isolation::class, method: 'field')]
#[RemoveHook('query_alter', class: Isolation::class, method: 'query')]
#[RemoveHook('entity_build_defaults_alter', class: Isolation::class, method: 'build')]
#[RemoveHook('entity_type_alter', class: Isolation::class, method: 'storage')]
#[RemoveHook('activity_insert', class: Isolation::class, method: 'notify')]
final class Open {

  /**
   * Does nothing, as Drupal can't have a hook with an order and nobody in it.
   */
  #[Hook('entity_field_access_alter')]
  #[Hook('query_alter')]
  #[Hook('entity_type_alter')]
  #[Hook('activity_insert')]
  public function nothing(): void {}

}
