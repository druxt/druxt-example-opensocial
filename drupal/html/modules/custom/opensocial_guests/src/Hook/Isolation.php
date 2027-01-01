<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Hook;

use Drupal\Core\Access\AccessResult;
use Drupal\Core\Access\AccessResultInterface;
use Drupal\Core\Database\Connection;
use Drupal\Core\Database\Query\AlterableInterface;
use Drupal\Core\Database\Query\SelectInterface;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\Entity\ContentEntityTypeInterface;
use Drupal\Core\Entity\EntityInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Hook\Attribute\Hook;
use Drupal\Core\Hook\Order\Order;
use Drupal\Core\Session\AccountInterface;
use Drupal\opensocial_guests\Entity\RelationshipStorage;
use Drupal\opensocial_guests\Entity\VoteResultStorage;
use Drupal\opensocial_guests\Spaces;

/**
 * Keeps what is in one space from everyone who is not in it.
 *
 * None of this names a type of content. An entity nobody thought of has a mark
 * like any other, and is hidden like any other.
 */
final class Isolation {

  /**
   * The entity types by the tables they are in, with the name of the ID.
   *
   * @var string[][]|null
   */
  private ?array $tables = NULL;

  public function __construct(
    private readonly Spaces $spaces,
    private readonly EntityTypeManagerInterface $entityTypeManager,
    private readonly Connection $database,
  ) {}

  /**
   * Marks what comes from a guest. It is part of the save, or nothing is saved.
   */
  #[Hook('entity_insert')]
  public function insert(EntityInterface $entity): void {
    if ($entity instanceof ContentEntityInterface) {
      $this->spaces->add($entity);
    }
  }

  /**
   * Forgets what is deleted.
   */
  #[Hook('entity_delete')]
  public function delete(EntityInterface $entity): void {
    if ($entity instanceof ContentEntityInterface) {
      $this->spaces->remove($entity);
    }
  }

  /**
   * Refuses everything that is in another space, whatever is asked of it.
   */
  #[Hook('entity_access')]
  public function access(EntityInterface $entity, string $operation, AccountInterface $account): AccessResultInterface {
    return AccessResult::forbiddenIf($this->spaces->hides($entity, $account))
      ->addCacheContexts(['guest_space']);
  }

  /**
   * Refuses a field that names something in another space.
   *
   * It is after the other modules, as one of them puts its own answer over what
   * the rest said.
   */
  #[Hook('entity_field_access_alter', order: Order::Last)]
  public function field(array &$grants, array $context): void {
    if ($context['operation'] === 'view' && $context['items']) {
      $grants['opensocial_guests_space'] = AccessResult::forbiddenIf($this->spaces->hidesTarget($context['items'], $context['account']))
        ->addCacheContexts(['guest_space']);
    }
  }

  /**
   * Leaves other spaces out of every list, count and view.
   *
   * It is last, to find every table that the others joined.
   */
  #[Hook('query_alter', order: Order::Last)]
  public function query(AlterableInterface $query): void {
    if ($query instanceof SelectInterface && $this->isRead($query)) {
      $account = $query->getMetaData('account');
      $mine = $this->spaces->readBy($account instanceof AccountInterface ? $account : NULL);
      if ($mine !== NULL) {
        $this->narrow($query, $mine);
        $this->settle($query);
      }
    }
  }

  /**
   * Has two types loaded and counted for each space.
   */
  #[Hook('entity_type_alter', order: Order::Last)]
  public function storage(array &$entity_types): void {
    $entity_types['group_content']->setStorageClass(RelationshipStorage::class);
    $entity_types['vote_result']->setStorageClass(VoteResultStorage::class);
  }

  /**
   * Notifies nobody of what they can't read.
   *
   * Open Social keeps who is told of what in a table of its own, and counts what
   * is in it with no word of access.
   */
  #[Hook('activity_insert', order: Order::Last)]
  public function notify(EntityInterface $activity): void {
    $space = $this->spaces->of($activity);
    if ($space !== Spaces::SHARED) {
      $this->database->delete('activity_notification_status')
        ->condition('aid', $activity->id())
        ->condition('uid', $this->spaces->guests($space) ?: [0], 'NOT IN')
        ->execute();
    }
  }

  /**
   * Shows nothing of a hidden entity where it is drawn without being asked for.
   */
  #[Hook('entity_build_defaults_alter')]
  public function build(array &$build, EntityInterface $entity): void {
    if ($this->spaces->hides($entity)) {
      $build['#access'] = FALSE;
    }
  }

  /**
   * Whether a query is for somebody to read: a view, or a list with access.
   *
   * Open Social counts the members of a group with no access asked for.
   */
  private function isRead(SelectInterface $query): bool {
    $types = array_keys($this->entityTypeManager->getDefinitions());
    return $query->hasAnyTag('views', 'comment_filter', 'entity_access', 'entity_query_group_content', ...array_map(fn ($type) => "{$type}_access", $types));
  }

  /**
   * Adds the rule for each entity's table in a query, and in those inside it.
   */
  private function narrow(SelectInterface $query, int $mine): void {
    foreach ($query->getTables() as $alias => $table) {
      if ($table['table'] instanceof SelectInterface) {
        $this->narrow($table['table'], $mine);
        continue;
      }
      if (!isset($this->tables()[$table['table']])) {
        continue;
      }
      [$type, $id] = $this->tables()[$table['table']];
      $name = 'guests_' . $query->nextPlaceholder();
      $query->where("NOT EXISTS (SELECT 1 FROM {opensocial_guests_mark} [$name] WHERE [$name].[entity_type] = :{$name}_type AND [$name].[entity_id] = [$alias].[$id] AND [$name].[space] <> :{$name}_space)", [
        ":{$name}_type" => $type,
        ":{$name}_space" => $mine,
      ]);
    }
    foreach ($query->getUnion() as $union) {
      $this->narrow($union['query'], $mine);
    }
  }

  /**
   * Has a list put things of the same second in one order.
   *
   * Without it the database gives them as it finds them, and that can be another
   * order for everyone once a guest has written.
   */
  private function settle(SelectInterface $query): void {
    if (!$query->hasTag('views') || !$query->getOrderBy() || $query->getGroupBy()) {
      return;
    }
    foreach ($query->getFields() as $field) {
      $table = $query->getTables()[$field['table']]['table'] ?? NULL;
      if (is_string($table) && ($this->tables()[$table][1] ?? NULL) === $field['field']) {
        $query->orderBy("$field[table].$field[field]", 'DESC');
        return;
      }
    }
  }

  /**
   * The tables that have entities in them.
   */
  private function tables(): array {
    if ($this->tables === NULL) {
      $this->tables = [];
      foreach ($this->entityTypeManager->getDefinitions() as $type => $definition) {
        if (!$definition instanceof ContentEntityTypeInterface) {
          continue;
        }
        foreach ([$definition->getBaseTable(), $definition->getDataTable(), $definition->getRevisionTable(), $definition->getRevisionDataTable()] as $table) {
          if ($table) {
            $this->tables[$table] = [$type, $definition->getKey('id')];
          }
        }
      }
    }
    return $this->tables;
  }

}
