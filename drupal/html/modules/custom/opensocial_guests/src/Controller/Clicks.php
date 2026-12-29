<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Controller;

use Drupal\Core\Controller\ControllerBase;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\group\Entity\GroupInterface;
use Drupal\opensocial_guests\Guests;
use Drupal\opensocial_guests\Likes;
use Drupal\opensocial_guests\Membership;
use Drupal\opensocial_guests\Spaces;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * What a guest does with one press: like something, and join a group.
 *
 * JSON:API can do neither. To it, a like is on a node, whatever it is on. And
 * it asks who may join a group without saying which group.
 */
final class Clicks extends ControllerBase {

  public function __construct(
    private readonly Guests $guests,
    private readonly Likes $likes,
    private readonly Membership $membership,
    private readonly Spaces $spaces,
  ) {}

  /**
   * Likes something, or takes the like back.
   */
  public function like(Request $request): JsonResponse {
    [$type, $id, $liked] = $this->asked($request, 'liked');
    $entity = $this->find($type, $id);
    if (!like_and_dislike_can_vote($this->currentUser(), 'like', $entity)) {
      throw new AccessDeniedHttpException('This can’t be liked.');
    }
    $this->guests->click(fn () => $this->likes->set($entity, $liked));
    return $this->say($this->likes->on($entity));
  }

  /**
   * Joins a group, or leaves it.
   */
  public function member(Request $request): JsonResponse {
    [$type, $id, $member] = $this->asked($request, 'member');
    $group = $this->find($type, $id);
    if (!$group instanceof GroupInterface) {
      throw new BadRequestHttpException('Only a group has members.');
    }
    $this->guests->click(fn () => $this->membership->set($group, $member));
    return $this->say(['member' => $member]);
  }

  /**
   * What a guest asks for: JSON:API's name of a type, a UUID, and yes or no.
   */
  private function asked(Request $request, string $what): array {
    if (!$this->spaces->isGuest()) {
      throw new AccessDeniedHttpException('The members of this demo only read. Join as a guest to write.');
    }
    $asked = json_decode($request->getContent(), TRUE);
    if (!is_array($asked) || !is_string($asked['type'] ?? NULL) || !is_string($asked['id'] ?? NULL) || !is_bool($asked[$what] ?? NULL)) {
      throw new BadRequestHttpException("Send a type, an ID, and $what as true or false.");
    }
    return [$asked['type'], $asked['id'], $asked[$what]];
  }

  /**
   * What is meant, if the guest may read it. Anything else is not there.
   */
  private function find(string $name, string $uuid): ContentEntityInterface {
    [$type, $bundle] = explode('--', $name) + [1 => ''];
    $found = $this->entityTypeManager()->hasDefinition($type) && $this->entityTypeManager()->getDefinition($type)->hasKey('uuid')
      ? $this->entityTypeManager()->getStorage($type)->loadByProperties(['uuid' => $uuid])
      : [];
    $entity = reset($found);
    if (!$entity instanceof ContentEntityInterface || $entity->bundle() !== $bundle || !$entity->access('view')) {
      throw new NotFoundHttpException('There is nothing here.');
    }
    return $entity;
  }

  /**
   * An answer that nothing keeps.
   */
  private function say(array $answer): JsonResponse {
    return new JsonResponse($answer, headers: ['Cache-Control' => 'private, no-store']);
  }

}
