<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Hook;

use Drupal\Core\Access\AccessResult;
use Drupal\Core\Access\AccessResultInterface;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\Entity\ContentEntityTypeInterface;
use Drupal\Core\Entity\EntityInterface;
use Drupal\Core\Hook\Attribute\Hook;
use Drupal\Core\Hook\Order\Order;
use Drupal\Core\Session\AccountInterface;
use Drupal\Core\Session\AccountProxyInterface;
use Drupal\opensocial_guests\Guests;
use Drupal\opensocial_guests\Spaces;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Lets guests write, and nobody else.
 *
 * Everyone who visits reads as the same demo accounts, so what one of those
 * wrote would be in front of all of them.
 */
final class Writing {

  /**
   * What anyone else is told.
   */
  private const JOIN = 'The members of this demo only read. Join as a guest to write.';

  /**
   * Whether this request saves something that a guest may.
   */
  private bool $writes = FALSE;

  public function __construct(
    private readonly Guests $guests,
    private readonly Spaces $spaces,
    private readonly AccountProxyInterface $currentUser,
  ) {}

  /**
   * Refuses to change or delete, but to a guest.
   */
  #[Hook('entity_access')]
  public function change(EntityInterface $entity, string $operation, AccountInterface $account): AccessResultInterface {
    return in_array($operation, ['update', 'delete'], TRUE) ? $this->refuseMembers($account) : AccessResult::neutral();
  }

  /**
   * Refuses to create, but to a guest, and what a guest does not write.
   */
  #[Hook('entity_create_access')]
  public function create(AccountInterface $account, array $context, ?string $bundle): AccessResultInterface {
    $refused = $this->refuseMembers($account);
    if ($refused->isForbidden() || !$this->spaces->isGuest($account)) {
      return $refused;
    }
    return AccessResult::forbiddenIf(!$this->guests->fieldsOf($context['entity_type_id'], $bundle ?? $context['entity_type_id']), 'Guests of this demo do not write this.')
      ->cachePerUser();
  }

  /**
   * Refuses a guest every field but the ones the site's forms have.
   *
   * It is after the other modules, as one of them lets members publish.
   */
  #[Hook('entity_field_access_alter', order: Order::Last)]
  public function field(array &$grants, array $context): void {
    if ($context['operation'] !== 'edit' || !$this->spaces->isGuest($context['account'])) {
      return;
    }
    $field = $context['field_definition'];
    $allowed = $this->guests->fieldsOf($field->getTargetEntityTypeId(), $field->getTargetBundle());
    $grants['opensocial_guests_form'] = AccessResult::forbiddenIf(!in_array($field->getName(), $allowed, TRUE), 'Guests of this demo do not fill this in.')
      ->cachePerUser();
  }

  /**
   * Has each entity checked when a guest saves it.
   */
  #[Hook('entity_type_alter')]
  public function constrain(array &$entity_types): void {
    foreach ($entity_types as $type) {
      if ($type instanceof ContentEntityTypeInterface) {
        $type->addConstraint('GuestWriting');
      }
    }
  }

  /**
   * Stops a save that nothing before it refused.
   *
   * Drupal has more ways to write than JSON:API: a button that follows or likes,
   * a form of another module. What Drupal saves along with a guest's topic, as
   * the line about it in the stream, is part of the same request.
   */
  #[Hook('entity_presave')]
  #[Hook('entity_predelete')]
  public function save(EntityInterface $entity): void {
    $space = $this->spaces->readBy();
    if (!$entity instanceof ContentEntityInterface || $space === NULL || $this->currentUser->isAnonymous()) {
      return;
    }
    if ($space !== Spaces::SHARED && ($this->guests->isClicking() || $this->guests->fieldsOf($entity->getEntityTypeId(), $entity->bundle()))) {
      $this->writes = TRUE;
    }
    if (!$this->writes) {
      throw new AccessDeniedHttpException($space === Spaces::SHARED ? self::JOIN : 'Guests of this demo do not write this.');
    }
  }

  /**
   * Counts what a guest writes.
   */
  #[Hook('entity_insert')]
  #[Hook('entity_update')]
  public function count(EntityInterface $entity): void {
    if ($entity instanceof ContentEntityInterface && $this->guests->fieldsOf($entity->getEntityTypeId(), $entity->bundle())) {
      $this->guests->wrote();
    }
  }

  /**
   * Forbids it to anyone but a guest and an administrator.
   */
  private function refuseMembers(AccountInterface $account): AccessResultInterface {
    return AccessResult::forbiddenIf($this->spaces->readBy($account) === Spaces::SHARED, self::JOIN)
      ->cachePerUser();
  }

}
