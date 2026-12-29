<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Comment;

use Drupal\comment\CommentInterface;
use Drupal\comment\CommentStatistics as CoreCommentStatistics;
use Drupal\Core\Entity\EntityChangedInterface;
use Drupal\opensocial_guests\Spaces;
use Drupal\user\EntityOwnerInterface;

/**
 * Leaves guests out of the numbers on what everyone reads.
 *
 * Drupal keeps one number of comments and one last writer for each topic. On a
 * shared one, a guest's comment would change them for every reader.
 */
final class CommentStatistics extends CoreCommentStatistics {

  /**
   * What knows the spaces.
   */
  private Spaces $spaces;

  /**
   * Sets what knows the spaces.
   */
  public function setSpaces(Spaces $spaces): void {
    $this->spaces = $spaces;
  }

  /**
   * {@inheritdoc}
   */
  public function update(CommentInterface $comment) {
    // Drupal's own does nothing then, and nor does the rest of this.
    if (!$this->state->get('comment.maintain_entity_statistics')) {
      return;
    }
    $entity = $comment->getCommentedEntity();
    if (!$entity || $this->spaces->of($entity) !== Spaces::SHARED) {
      parent::update($comment);
      return;
    }
    // What a guest does there leaves them as they are, and so does an answer to
    // it. Drupal asks for the numbers before a new comment has its mark.
    if ($this->spaces->belonging($comment) !== Spaces::SHARED) {
      return;
    }
    parent::update($comment);
    $guests = $this->database->select('opensocial_guests_mark', 'm')
      ->fields('m', ['entity_id'])
      ->condition('entity_type', 'user');
    $hidden = $this->database->select('opensocial_guests_mark', 'h')
      ->fields('h', ['entity_id'])
      ->condition('entity_type', 'comment');
    $comments = $this->database->select('comment_field_data', 'c')
      ->fields('c', ['cid', 'changed', 'uid'])
      ->condition('entity_id', $entity->id())
      ->condition('entity_type', $entity->getEntityTypeId())
      ->condition('field_name', $comment->getFieldName())
      ->condition('status', CommentInterface::PUBLISHED)
      ->condition('default_langcode', 1)
      ->condition('uid', $guests, 'NOT IN')
      ->condition('cid', $hidden, 'NOT IN')
      ->orderBy('created', 'DESC')
      ->orderBy('cid', 'DESC')
      ->execute()
      ->fetchAll();
    $last = $comments[0] ?? NULL;
    // With no comment, Drupal has the writer and the time of the topic itself.
    $this->database->update('comment_entity_statistics')
      ->fields([
        'cid' => $last->cid ?? 0,
        'comment_count' => count($comments),
        'last_comment_timestamp' => $last->changed ?? ($entity instanceof EntityChangedInterface ? $entity->getChangedTimeAcrossTranslations() : 0),
        'last_comment_uid' => $last->uid ?? ($entity instanceof EntityOwnerInterface ? $entity->getOwnerId() : 0),
      ])
      ->condition('entity_id', $entity->id())
      ->condition('entity_type', $entity->getEntityTypeId())
      ->condition('field_name', $comment->getFieldName())
      ->execute();
    // Another reader may have had it loaded with the numbers from before.
    $this->entityTypeManager->getStorage($entity->getEntityTypeId())->resetCache([$entity->id()]);
  }

}
