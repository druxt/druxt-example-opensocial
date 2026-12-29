<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\activity_creator\ActivityFactory;
use Drupal\message\Entity\Message;

/**
 * Keeps what a guest does apart from the lines that Drupal's streams have.
 *
 * Open Social puts comments on one thing together in one line, and deletes the
 * lines it had. A guest's comment would do that to everyone's.
 */
final class Activities extends ActivityFactory {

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
  protected function getAggregationSettings(Message $message) {
    return $this->spaces->of($message) === Spaces::SHARED ? parent::getAggregationSettings($message) : FALSE;
  }

  /**
   * {@inheritdoc}
   */
  protected function getAggregationAuthorsCount(array $data) {
    $related = $data['related_object'][0]['target_type'] === 'comment' ? $this->getActivityRelatedEntity($data) : [];
    if (empty($related['target_id'])) {
      return 0;
    }
    $query = $this->database->select('comment_field_data', 'c');
    $query->addExpression('COUNT(DISTINCT c.uid)');
    return $query->condition('c.status', 1)
      ->condition('c.entity_type', $related['target_type'])
      ->condition('c.entity_id', $related['target_id'])
      ->condition('c.uid', $this->spaces->everyGuest(), 'NOT IN')
      ->execute()
      ->fetchField();
  }

}
