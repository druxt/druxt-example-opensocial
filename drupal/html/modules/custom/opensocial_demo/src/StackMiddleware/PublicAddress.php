<?php

declare(strict_types=1);

namespace Drupal\opensocial_demo\StackMiddleware;

use Drupal\Core\Site\Settings;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\HttpKernelInterface;

/**
 * Has Drupal answer at the site's public address, whatever address it is on.
 *
 * The frontend asks Drupal at an address inside the host. Drupal puts the
 * address of a request in the links it makes and in the name of its session's
 * cookie, so each request gets the public one here.
 */
final class PublicAddress implements HttpKernelInterface {

  public function __construct(private readonly HttpKernelInterface $app) {}

  /**
   * {@inheritdoc}
   */
  public function handle(Request $request, int $type = self::MAIN_REQUEST, bool $catch = TRUE): Response {
    $url = parse_url((string) Settings::get('opensocial_demo_url', ''));
    if (!empty($url['host'])) {
      $secure = ($url['scheme'] ?? '') === 'https';
      $host = $url['host'] . (isset($url['port']) ? ':' . $url['port'] : '');
      $request->headers->set('HOST', $host);
      $request->server->add([
        'HTTP_HOST' => $host,
        'HTTPS' => $secure ? 'on' : 'off',
        'SERVER_PORT' => $url['port'] ?? ($secure ? 443 : 80),
      ]);
      // Drupal set these from the request as it came.
      $root = ($secure ? 'https://' : 'http://') . $host;
      $GLOBALS['base_root'] = $root;
      $GLOBALS['base_url'] = $root;
      $GLOBALS['base_secure_url'] = "https://$host";
      $GLOBALS['base_insecure_url'] = "http://$host";
    }
    return $this->app->handle($request, $type, $catch);
  }

}
