<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests;

use Drupal\Core\Config\ConfigFactoryInterface;
use Drupal\Core\Config\ImmutableConfig;
use Drupal\Core\Database\Connection;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\Flood\FloodInterface;
use Drupal\Core\Lock\LockBackendInterface;
use Drupal\Core\Session\AccountProxyInterface;
use Drupal\user\UserInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;

/**
 * Makes guests, and counts what they do.
 */
final class Guests {

  /**
   * Where the pictures are that a guest gets one of.
   */
  public const PICTURES = 'public://guests';

  private const JOINS = 'opensocial_guests.join';
  private const WRITES = 'opensocial_guests.write';
  private const CLICKS = 'opensocial_guests.click';

  /**
   * The time that guests of one address are counted over, in seconds.
   */
  private const HOUR = 3600;

  /**
   * The time that what a guest writes is counted over, in seconds.
   */
  private const TEN_MINUTES = 600;

  /**
   * Whether a click of a guest is being saved.
   */
  private bool $clicking = FALSE;

  public function __construct(
    private readonly ConfigFactoryInterface $config,
    private readonly Connection $database,
    private readonly EntityTypeManagerInterface $entityTypeManager,
    private readonly FloodInterface $flood,
    private readonly LockBackendInterface $lock,
    private readonly AccountProxyInterface $currentUser,
    private readonly Spaces $spaces,
  ) {}

  /**
   * Makes a guest, in a space of their own or the one an invite leads to.
   *
   * Every refusal is one of Symfony's own, so the answer has its status.
   */
  public function join(string $invite, string $address): UserInterface {
    // One at a time: the name, the place and the count are all read first.
    $this->hold(self::JOINS);
    try {
      $from = self::network($address);
      if (!$this->flood->isAllowed(self::JOINS, $this->limit('guests_per_address'), self::HOUR, $from)) {
        throw new TooManyRequestsHttpException(self::HOUR, 'Too many guests came from your address. Try again in an hour.');
      }
      $space = $invite === '' ? NULL : $this->spaces->find($invite);
      if ($invite !== '' && $space === NULL) {
        throw new NotFoundHttpException('This invite has ended.');
      }
      if ($space !== NULL && count($this->spaces->guests($space)) >= $this->limit('guests_per_space')) {
        throw new ConflictHttpException('This space is full.');
      }
      $transaction = $this->database->startTransaction();
      try {
        $space ??= $this->spaces->create();
        $guest = $this->spaces->within($space, $this->make(...));
      }
      catch (\Throwable $error) {
        $transaction->rollBack();
        throw $error;
      }
      unset($transaction);
      $this->flood->register(self::JOINS, self::HOUR, $from);
      return $guest;
    }
    finally {
      $this->lock->release(self::JOINS);
    }
  }

  /**
   * Makes the account, with no email address and no password.
   */
  private function make(): UserInterface {
    $users = $this->entityTypeManager->getStorage('user');
    $taken = $this->database->select('users_field_data', 'u')->fields('u', ['name'])->execute()->fetchCol();
    $name = Names::pick($taken) ?? throw new ServiceUnavailableHttpException(self::HOUR, 'There are too many guests today. Try again tomorrow.');
    $guest = $users->create([
      'name' => $name,
      'roles' => [$this->settings()->get('role')],
      'status' => 1,
    ]);
    $guest->save();

    $profiles = $this->entityTypeManager->getStorage('profile');
    // Open Social makes one with an account.
    $profile = $profiles->loadByProperties(['uid' => $guest->id(), 'type' => 'profile']);
    $profile = reset($profile) ?: $profiles->create(['uid' => $guest->id(), 'type' => 'profile', 'status' => 1, 'is_default' => 1]);
    $files = $this->entityTypeManager->getStorage('file');
    $pictures = $files->getQuery()->accessCheck(FALSE)->condition('uri', self::PICTURES . '/', 'STARTS_WITH')->execute();
    if ($pictures) {
      $picture = $files->load(array_rand($pictures));
      $profile->set('field_profile_image', [
        'target_id' => $picture->id(),
        'alt' => 'A drawing of a ' . str_replace('-', ' ', pathinfo($picture->getFileUri(), PATHINFO_FILENAME)),
      ]);
    }
    $profile->save();
    return $guest;
  }

  /**
   * What stands for an address, as Drupal's flood table keeps it.
   *
   * One visitor has all the addresses of an IPv6 network, so those are one.
   */
  private static function network(string $address): string {
    $bytes = (string) @inet_pton($address);
    return strlen($bytes) === 16 ? inet_ntop(substr($bytes, 0, 8) . str_repeat("\0", 8)) . '/64' : $address;
  }

  /**
   * The fields a guest fills in, which are none for what they do not write.
   */
  public function fieldsOf(string $type, ?string $bundle): array {
    $writes = $this->settings()->get('writes') ?? [];
    if ($bundle !== NULL) {
      return $writes["$type--$bundle"] ?? [];
    }
    // A field of the type itself, with no bundle to go by.
    return array_unique(array_merge(...array_values(array_filter($writes, static fn (string $key): bool => str_starts_with($key, "$type--"), ARRAY_FILTER_USE_KEY))));
  }

  /**
   * Whether a guest has not written too much of late.
   */
  public function mayWrite(int $uid): bool {
    return $this->flood->isAllowed(self::WRITES, $this->limit('writes'), self::TEN_MINUTES, (string) $uid);
  }

  /**
   * Counts something the current guest wrote.
   */
  public function wrote(): void {
    if ($this->spaces->isGuest()) {
      $this->flood->register(self::WRITES, self::TEN_MINUTES, (string) $this->currentUser->id());
    }
  }

  /**
   * Saves what a click of the current guest does, all of it or nothing.
   */
  public function click(callable $does): void {
    $uid = (string) $this->currentUser->id();
    $name = self::CLICKS . ".$uid";
    // One at a time, or two quick ones would both find no like and make one.
    $this->hold($name);
    try {
      if (!$this->flood->isAllowed(self::CLICKS, $this->limit('clicks'), self::TEN_MINUTES, $uid)) {
        throw new TooManyRequestsHttpException(self::TEN_MINUTES, 'That was a lot at once. Wait a few minutes, then try again.');
      }
      $this->clicking = TRUE;
      $transaction = $this->database->startTransaction();
      try {
        $does();
        $this->flood->register(self::CLICKS, self::TEN_MINUTES, $uid);
      }
      catch (\Throwable $error) {
        $transaction->rollBack();
        throw $error;
      }
      unset($transaction);
    }
    finally {
      $this->clicking = FALSE;
      $this->lock->release($name);
    }
  }

  /**
   * Waits for a lock, as long as somebody waits for a page.
   */
  private function hold(string $name): void {
    $until = time() + 10;
    while (!$this->lock->acquire($name)) {
      if (time() >= $until) {
        throw new ServiceUnavailableHttpException(5, 'Too many people do this right now. Try again.');
      }
      $this->lock->wait($name, 1);
    }
  }

  /**
   * Whether what is saved now comes from a click.
   */
  public function isClicking(): bool {
    return $this->clicking;
  }

  /**
   * One of the limits.
   */
  private function limit(string $name): int {
    return (int) $this->settings()->get("limits.$name");
  }

  /**
   * The settings.
   */
  private function settings(): ImmutableConfig {
    return $this->config->get('opensocial_guests.settings');
  }

}
