<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Session\AccountProxyInterface;
use Drupal\group\Entity\GroupInterface;
use Drupal\user\UserInterface;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/**
 * Puts a guest in a group, and takes them out.
 */
final class Membership {

  public function __construct(
    private readonly EntityTypeManagerInterface $entityTypeManager,
    private readonly AccountProxyInterface $currentUser,
  ) {}

  /**
   * Has the guest be a member or not. It says how it should be after.
   */
  public function set(GroupInterface $group, bool $member): void {
    $guest = $this->entityTypeManager->getStorage('user')->load($this->currentUser->id());
    assert($guest instanceof UserInterface);
    if ((bool) $group->getMember($guest) === $member) {
      return;
    }
    if (!$member) {
      if (!$group->hasPermission('leave group', $guest)) {
        throw new AccessDeniedHttpException('You can’t leave this group.');
      }
      $group->removeMember($guest);
      return;
    }
    // Open Social asks for both: what a member may do, and what this group does.
    if (!$this->takes($group) || !$group->hasPermission('join group', $guest)) {
      throw new AccessDeniedHttpException('Nobody can join this group by themselves.');
    }
    $group->addMember($guest);
  }

  /**
   * Whether a group lets a member join with no invitation and no request.
   */
  public function takes(GroupInterface $group): bool {
    return $group->hasField('field_group_allowed_join_method')
      && array_column($group->get('field_group_allowed_join_method')->getValue(), 'value') === ['direct'];
  }

}
