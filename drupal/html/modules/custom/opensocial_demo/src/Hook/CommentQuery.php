<?php

declare(strict_types=1);

namespace Drupal\opensocial_demo\Hook;

use Drupal\Core\Database\Query\AlterableInterface;
use Drupal\Core\Database\Query\SelectInterface;
use Drupal\Core\Hook\Attribute\Hook;

/**
 * Lets JSON:API filter and sort comments.
 *
 * JSON:API checks that a reader may see what each comment is on. Open Social has
 * comments on content and on posts, and Drupal's entity query joins the posts to
 * the content instead of to the comments. The database refuses that query, so
 * each filtered list of comments was a 500.
 */
final class CommentQuery {

  /**
   * Joins the posts to the comments on them.
   */
  #[Hook('query_entity_query_comment_alter')]
  public function joinPosts(AlterableInterface $query): void {
    if (!$query instanceof SelectInterface) {
      return;
    }
    $tables = &$query->getTables();
    foreach ($tables as &$table) {
      if ($table['table'] === 'post_field_data' && is_string($table['condition'])) {
        $table['condition'] = preg_replace(
          '/\[?\bnode\w*\]?\.\[?id\b\]?/',
          "[comment_field_data].[entity_id] AND [comment_field_data].[entity_type] = 'post'",
          $table['condition'],
        );
      }
    }
  }

}
