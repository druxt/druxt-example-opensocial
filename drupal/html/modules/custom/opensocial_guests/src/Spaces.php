<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\Component\Utility\Crypt;
use Drupal\Core\Database\Connection;
use Drupal\Core\Database\Query\SelectInterface;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\Entity\EntityInterface;
use Drupal\Core\Field\FieldItemListInterface;
use Drupal\Core\PrivateKey;
use Drupal\Core\Session\AccountInterface;
use Drupal\Core\Session\AccountProxyInterface;
use Drupal\Core\Site\Settings;
use Drupal\user\EntityOwnerInterface;

/**
 * Knows which space everything is in.
 *
 * Every entity that comes from a guest gets a mark as it is saved: its type, its
 * ID and the space. What has no mark is shared, and everyone sees it. All the
 * rules read this one table, so they hold for a type nobody thought of.
 */
final class Spaces {

  /**
   * The space of what is shared, and of a reader who is not a guest.
   */
  public const SHARED = 0;

  /**
   * The space of what no reader sees.
   */
  public const NOBODY = -1;

  /**
   * The marks read in this request, by entity type and ID.
   *
   * @var int[][]
   */
  private array $marks = [];

  /**
   * The space that everything saved now goes in, while a guest joins.
   */
  private ?int $joining = NULL;

  /**
   * The space that is read for now, whoever asks.
   */
  private ?int $reading = NULL;

  public function __construct(
    private readonly Connection $database,
    private readonly AccountProxyInterface $currentUser,
    private readonly PrivateKey $privateKey,
  ) {}

  /**
   * The space an account reads, or NULL for an administrator, who reads all.
   *
   * It asks for the role and not a permission, as the caches ask it before
   * Drupal has worked out the permissions.
   */
  public function readBy(?AccountInterface $account = NULL): ?int {
    if ($this->reading !== NULL) {
      return $this->reading;
    }
    $account ??= $this->currentUser;
    $id = (int) $account->id();
    if ($id === 1 || in_array('administrator', $account->getRoles(), TRUE)) {
      return NULL;
    }
    return $id ? $this->mark('user', $id) : self::SHARED;
  }

  /**
   * Whether an account is a guest.
   */
  public function isGuest(?AccountInterface $account = NULL): bool {
    return $this->readBy($account) > self::SHARED;
  }

  /**
   * Whether an entity is there for others and not for this account.
   */
  public function hides(EntityInterface $entity, ?AccountInterface $account = NULL): bool {
    $mine = $this->readBy($account);
    return $mine !== NULL && !in_array($this->of($entity), [self::SHARED, $mine], TRUE);
  }

  /**
   * Whether a field names something that is hidden from an account.
   */
  public function hidesTarget(FieldItemListInterface $items, ?AccountInterface $account = NULL): bool {
    $mine = $this->readBy($account);
    return $mine !== NULL && array_diff($this->ofTargets($items), [self::SHARED, $mine]);
  }

  /**
   * The space of an entity: its mark, or else its owner's.
   */
  public function of(EntityInterface $entity): int {
    if (!$entity instanceof ContentEntityInterface) {
      return self::SHARED;
    }
    $space = $entity->isNew() ? self::SHARED : $this->mark($entity->getEntityTypeId(), (int) $entity->id());
    if ($space === self::SHARED && $entity instanceof EntityOwnerInterface) {
      $space = $this->mark('user', (int) $entity->getOwnerId());
    }
    return $space;
  }

  /**
   * The space that an entity belongs in, whether or not it has its mark yet.
   *
   * It is where it comes from, or what it is about, as an answer to a guest is.
   */
  public function belonging(ContentEntityInterface $entity): int {
    $spaces = [$this->joining ?? max(self::SHARED, $this->readBy() ?? self::SHARED), $this->of($entity)];
    foreach ($entity->getFields(FALSE) as $items) {
      array_push($spaces, ...$this->ofTargets($items));
    }
    $spaces = array_unique(array_diff($spaces, [self::SHARED]));
    // What is about two spaces would tell each about the other.
    return count($spaces) > 1 ? self::NOBODY : (reset($spaces) ?: self::SHARED);
  }

  /**
   * Marks a new entity, if it comes from a guest or is about something that did.
   */
  public function add(ContentEntityInterface $entity): void {
    $space = $this->belonging($entity);
    if ($space === self::SHARED) {
      return;
    }
    $type = $entity->getEntityTypeId();
    $id = (int) $entity->id();
    $this->database->merge('opensocial_guests_mark')
      ->keys(['entity_type' => $type, 'entity_id' => $id])
      ->fields(['space' => $space])
      ->execute();
    $this->mark($type, $id);
    $this->marks[$type][$id] = $space;
  }

  /**
   * Takes away the mark of an entity that is gone.
   */
  public function remove(ContentEntityInterface $entity): void {
    $this->database->delete('opensocial_guests_mark')
      ->condition('entity_type', $entity->getEntityTypeId())
      ->condition('entity_id', $entity->id())
      ->execute();
    unset($this->marks[$entity->getEntityTypeId()][(int) $entity->id()]);
  }

  /**
   * The spaces of what a field points at.
   */
  private function ofTargets(FieldItemListInterface $items): array {
    $definition = $items->getFieldDefinition();
    if (!in_array($definition->getType(), ['entity_reference', 'entity_reference_revisions', 'dynamic_entity_reference', 'file', 'image'], TRUE)) {
      return [];
    }
    $spaces = [];
    $named = $this->typeNamedBy($items);
    foreach ($items as $item) {
      $type = $named ?? ($definition->getType() === 'dynamic_entity_reference' ? $item->target_type : $definition->getSetting('target_type'));
      if ($type && is_numeric($item->target_id)) {
        $spaces[] = $this->mark($type, (int) $item->target_id);
      }
    }
    return array_unique($spaces);
  }

  /**
   * The type a field points at, where the entity has it in a field of its own.
   *
   * A like says that it is on a node by the field's settings, whatever it is on.
   */
  private function typeNamedBy(FieldItemListInterface $items): ?string {
    $entity = $items->getEntity();
    return $items->getName() === 'entity_id' && $entity instanceof ContentEntityInterface && $entity->hasField('entity_type')
      ? ($entity->get('entity_type')->value ?: NULL)
      : NULL;
  }

  /**
   * The mark of one entity.
   */
  private function mark(string $type, int $id): int {
    $this->marks[$type] ??= array_map(intval(...), $this->database->select('opensocial_guests_mark', 'm')
      ->fields('m', ['entity_id', 'space'])
      ->condition('entity_type', $type)
      ->execute()
      ->fetchAllKeyed());
    return $this->marks[$type][$id] ?? self::SHARED;
  }

  /**
   * Makes a space.
   */
  public function create(): int {
    $seed = Crypt::randomBytesBase64(32);
    return (int) $this->database->insert('opensocial_guests_space')
      ->fields(['seed' => $seed, 'token' => hash('sha256', $this->tokenFrom($seed))])
      ->execute();
  }

  /**
   * The space an invite leads to, if there is one.
   */
  public function find(string $invite): ?int {
    $hash = hash('sha256', $invite);
    $space = $this->database->select('opensocial_guests_space', 's')
      ->fields('s')
      ->condition('token', $hash)
      ->execute()
      ->fetchObject();
    return $space && hash_equals($space->token, $hash) ? (int) $space->id : NULL;
  }

  /**
   * The invite to a space. The table has only its hash.
   */
  public function invite(int $space): string {
    return $this->tokenFrom((string) $this->database->select('opensocial_guests_space', 's')
      ->fields('s', ['seed'])
      ->condition('id', $space)
      ->execute()
      ->fetchField());
  }

  /**
   * An invite, which the database alone is not enough to make.
   */
  private function tokenFrom(string $seed): string {
    return Crypt::hmacBase64("opensocial_guests $seed", $this->privateKey->get() . Settings::getHashSalt());
  }

  /**
   * The accounts of a space's guests, by ID.
   *
   * @return int[]
   *   The IDs.
   */
  public function guests(int $space): array {
    return array_map(intval(...), $this->database->select('opensocial_guests_mark', 'm')
      ->fields('m', ['entity_id'])
      ->condition('entity_type', 'user')
      ->condition('space', $space)
      ->execute()
      ->fetchCol());
  }

  /**
   * Every guest there is, for a query that leaves them out.
   */
  public function everyGuest(): SelectInterface {
    return $this->database->select('opensocial_guests_mark', 'm')
      ->fields('m', ['entity_id'])
      ->condition('entity_type', 'user');
  }

  /**
   * Has a function read what one space reads.
   */
  public function readAs(int $space, callable $does): mixed {
    $before = $this->reading;
    $this->reading = $space;
    try {
      return $does();
    }
    finally {
      $this->reading = $before;
    }
  }

  /**
   * Puts all that a function saves in a space.
   */
  public function within(int $space, callable $does): mixed {
    $this->joining = $space;
    try {
      return $does();
    }
    finally {
      $this->joining = NULL;
    }
  }

}
