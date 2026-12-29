<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Session;

use Drupal\Component\Utility\Crypt;
use Drupal\Core\Session\SessionHandler as CoreSessionHandler;

/**
 * Keeps sessions without the address each came from, which Drupal adds.
 */
final class SessionHandler extends CoreSessionHandler {

  /**
   * {@inheritdoc}
   */
  public function doWrite(#[\SensitiveParameter] string $sessionId, string $data): bool {
    $written = parent::doWrite($sessionId, $data);
    $this->connection->update('sessions')
      ->fields(['hostname' => ''])
      ->condition('sid', Crypt::hashBase64($sessionId))
      ->execute();
    return $written;
  }

}
