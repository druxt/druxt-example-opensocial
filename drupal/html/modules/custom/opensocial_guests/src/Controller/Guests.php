<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Controller;

use Drupal\Core\Access\CsrfTokenGenerator;
use Drupal\Core\Controller\ControllerBase;
use Drupal\Core\Routing\RouteProviderInterface;
use Drupal\opensocial_guests\Guests as GuestMaker;
use Drupal\opensocial_guests\Likes;
use Drupal\opensocial_guests\Spaces;
use Drupal\user\LoginFinalizer;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

/**
 * What the site asks about guests.
 */
final class Guests extends ControllerBase {

  public function __construct(
    private readonly GuestMaker $guests,
    private readonly Spaces $spaces,
    private readonly CsrfTokenGenerator $csrfToken,
    private readonly LoginFinalizer $login,
    private readonly RouteProviderInterface $routes,
    private readonly Likes $likes,
  ) {}

  /**
   * Says that there are guests here, and to a guest who is in their space.
   */
  public function status(): JsonResponse {
    $space = (int) $this->spaces->readBy();
    $answer = ['guest' => FALSE];
    if ($space > Spaces::SHARED) {
      $guests = $this->entityTypeManager()->getStorage('user')->loadMultiple($this->spaces->guests($space));
      $answer = [
        'guest' => TRUE,
        'invite' => $this->spaces->invite($space),
        'people' => array_values(array_map(static fn ($guest): string => $guest->uuid(), $guests)),
        'likes' => (object) $this->likes->all(),
      ];
    }
    return new JsonResponse($answer, headers: ['Cache-Control' => 'private, no-store']);
  }

  /**
   * Makes a guest and signs them in.
   */
  public function join(Request $request): JsonResponse {
    // The site's server asks this, and a browser puts one of these on what it
    // sends. So no page can have a visitor join, its own site's or another's.
    if ($request->headers->has('Origin') || $request->headers->has('Sec-Fetch-Site')) {
      throw new AccessDeniedHttpException('Only the site itself asks this.');
    }
    $asked = json_decode($request->getContent(), TRUE);
    $invite = is_array($asked) ? ($asked['invite'] ?? '') : NULL;
    if (!is_string($invite) || strlen($invite) > 100) {
      throw new BadRequestHttpException('Send an invite, or nothing.');
    }
    $guest = $this->guests->join($invite, (string) $request->getClientIp());
    $this->login->finalizeLogin($guest);
    // These are the parts of Drupal's own answer to a login.
    $logout = ltrim($this->routes->getRouteByName('user.logout.http')->getPath(), '/');
    return new JsonResponse([
      'current_user' => [
        'uid' => $guest->id(),
        'roles' => $guest->getRoles(),
        'name' => $guest->getAccountName(),
      ],
      'csrf_token' => $this->csrfToken->get('rest'),
      'logout_token' => $this->csrfToken->get($logout),
    ]);
  }

}
