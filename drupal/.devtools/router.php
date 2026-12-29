<?php

/**
 * @file
 * Serves Drupal with PHP's own server, to try it on one machine.
 *
 * Run from the docroot: php -S 127.0.0.1:8888 ../.devtools/router.php
 *
 * Core's router looks for a file by its encoded path, so it misses a name that
 * has a space in it. This one decodes the path first. It also refuses the
 * private files, which nginx refuses on a host.
 */

$path = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$file = realpath(getcwd() . $path);
if ($file && str_starts_with($file, getcwd() . '/sites/default/files/private/')) {
  http_response_code(404);
  return TRUE;
}
if ($file && str_starts_with($file, getcwd() . '/') && is_file($file) && !str_ends_with($file, '.php')) {
  return FALSE;
}
// Core's answer is passed on, as its FALSE has the server serve the path.
return require getcwd() . '/.ht.router.php';
