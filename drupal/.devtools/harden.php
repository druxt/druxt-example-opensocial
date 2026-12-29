<?php

/**
 * @file
 * Closes what a public demo can't have open, in Drupal's own configuration.
 *
 * Run with: drush php:script .devtools/harden.php
 *
 * Everyone knows the password of every demo account, so each account may do
 * what is safe in a stranger's hands. The opensocial_demo module closes what
 * no permission does. README.md lists all of it.
 */

use Drupal\user\Entity\Role;

$config = \Drupal::configFactory();

// Accounts come from the demo, and from code. Nobody makes one, or asks for a
// password, and no account's change is announced.
$user = $config->getEditable('user.settings');
$user->set('register', 'admin_only');
foreach (array_keys($user->get('notify')) as $mail) {
  $user->set("notify.$mail", FALSE);
}
$user->save(TRUE);

// There is no search server, and each save would wait for one.
foreach (\Drupal::entityTypeManager()->getStorage('search_api_server')->loadMultiple() as $server) {
  $server->setStatus(FALSE)->save();
}

// Every account has this role.
$everyone = [
  'cancel account',
  'change own username',
  'select account cancellation method',
];
// What a site manager and a content manager keep, beside what a member has.
// It is all reading.
$managers = [
  'view all revisions',
  'view event revisions',
  'view node.event.field_content_visibility:group content',
  'view node.page.field_content_visibility:group content',
  'view node.topic.field_content_visibility:group content',
  'view page revisions',
  'view published event enrollment entities',
  'view topic revisions',
  'view unpublished post entities',
];

$member = Role::load('verified');
foreach ($everyone as $permission) {
  $member->revokePermission($permission);
}
$member->save();

$authenticated = Role::load('authenticated');
foreach ($everyone as $permission) {
  $authenticated->revokePermission($permission);
}
$authenticated->save();

$allowed = array_merge($member->getPermissions(), $managers);
foreach (['contentmanager', 'sitemanager'] as $id) {
  $role = Role::load($id);
  $taken = array_diff($role->getPermissions(), $allowed);
  foreach ($taken as $permission) {
    $role->revokePermission($permission);
  }
  $role->save();
  printf("%s: %d permissions taken, %d left.\n", $id, count($taken), count($role->getPermissions()));
}

// In each group, both roles were the group's administrator. They read all of
// it, and comment.
$roles = \Drupal::entityTypeManager()->getStorage('group_role');
$reads = array_filter(
  $roles->load('flexible_group-group_manager')->getPermissions(),
  static fn (string $permission): bool => str_starts_with($permission, 'view '),
);
foreach ($roles->loadMultiple() as $role) {
  if (in_array($role->getGlobalRoleId(), ['contentmanager', 'sitemanager'], TRUE)) {
    $role->set('admin', FALSE);
    $role->set('permissions', array_values(array_merge($reads, [
      'access comments',
      'access group_membership overview',
      'access posts in group',
      'edit own comments',
      'post comments',
    ])));
    $role->save();
  }
}
