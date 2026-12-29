<?php

/**
 * @file
 * Settings for every environment. Composer copies it to sites/default.
 *
 * On Lagoon, settings.lagoon.php has the database. Anywhere else it is in
 * settings.local.php, which .devtools/provision writes.
 */

// Web requests stop here while the site is installed or put back, before Drupal
// can cache anything of half a site.
if (PHP_SAPI !== 'cli' && file_exists(__DIR__ . '/files/.provisioning')) {
  http_response_code(503);
  header('Retry-After: 60');
  header('Cache-Control: no-store');
  exit;
}

// The members' files, and the copy .devtools/demo-reset puts back. Lagoon has
// this directory on the volume that every container shares, and its nginx serves
// nothing from it.
$settings['file_private_path'] = __DIR__ . '/files/private';

// Provision makes a salt of its own when the environment names none.
$salt = __DIR__ . '/files/private/salt';
if ($value = getenv('HASH_SALT') ?: (is_readable($salt) ? trim((string) file_get_contents($salt)) : '')) {
  $settings['hash_salt'] = hash('sha256', $value);
}
unset($salt, $value);

// The site's public address. Drupal has none of its own, as visitors reach it
// through the frontend, so it names this one in every link it makes.
$settings['opensocial_demo_url'] = getenv('SITE_URL') ?: getenv('LAGOON_ROUTE') ?: '';

// Only the site asks Drupal, and it names the visitor's address when they sign
// in or join. server/address.js works out which that is. Drupal counts by it.
// The web server in front of PHP may have read it already. Then the request comes
// from a public address, which is the visitor's, and the header is not read again.
$settings['reverse_proxy'] = TRUE;
$settings['reverse_proxy_addresses'] = \Symfony\Component\HttpFoundation\IpUtils::PRIVATE_RANGES;
$settings['reverse_proxy_trusted_headers'] = 2;

// What Drupal asks of MySQL and MariaDB.
foreach ($databases['default'] ?? [] as $target => $database) {
  $databases['default'][$target]['init_commands']['isolation_level'] = 'SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED';
}

// Nothing is sent, however a module sends it.
$config['symfony_mailer.mailer_transport.sendmail']['plugin'] = 'null';
$config['symfony_mailer.mailer_transport.sendmail']['configuration']['query'] = NULL;
$config['symfony_mailer.settings']['default_transport'] = 'sendmail';
$config['system.mail']['mailer_dsn'] = ['scheme' => 'null', 'host' => 'null'];

// A deploy replaces settings.php, so its directory stays writable.
$settings['skip_permissions_hardening'] = TRUE;
$settings['update_free_access'] = FALSE;
$settings['allow_authorize_operations'] = FALSE;
