<?php

declare(strict_types=1);

namespace Drupal\opensocial_demo\Hook;

use Drupal\Core\Access\AccessResult;
use Drupal\Core\Access\AccessResultInterface;
use Drupal\Core\Entity\EntityInterface;
use Drupal\Core\Field\FieldDefinitionInterface;
use Drupal\Core\Field\FieldItemListInterface;
use Drupal\Core\Hook\Attribute\Hook;
use Drupal\Core\Session\AccountInterface;

/**
 * What no permission closes: a person's own account, and uploads.
 *
 * Code that saves an entity by itself is not asked, so a module can still make
 * accounts.
 */
final class Access {

  /**
   * Whether an account is an administrator, which no demo account is.
   */
  private static function administers(AccountInterface $account): bool {
    return (int) $account->id() === 1 || in_array('administrator', $account->getRoles(), TRUE);
  }

  /**
   * Refuses to change an account or its profile, a person's own as well.
   */
  #[Hook('user_access')]
  #[Hook('profile_access')]
  public function user(EntityInterface $entity, string $operation, AccountInterface $account): AccessResultInterface {
    return AccessResult::forbiddenIf(
      in_array($operation, ['update', 'delete'], TRUE) && !self::administers($account),
      'The accounts of this demo stay as they are.',
    )->cachePerUser();
  }

  /**
   * Refuses each field of an account or its profile, and each that holds a file.
   */
  #[Hook('entity_field_access')]
  public function field(string $operation, FieldDefinitionInterface $field, AccountInterface $account, ?FieldItemListInterface $items = NULL): AccessResultInterface {
    if ($operation !== 'edit') {
      return AccessResult::neutral();
    }
    $holds_file = in_array($field->getType(), ['file', 'image'], TRUE)
      || $field->getSetting('target_type') === 'file';
    return AccessResult::forbiddenIf(
      (in_array($field->getTargetEntityTypeId(), ['profile', 'user'], TRUE) || $holds_file) && !self::administers($account),
      'This demo takes no files, and its accounts stay as they are.',
    )->cachePerUser();
  }

}
