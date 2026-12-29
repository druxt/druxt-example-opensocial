<?php

/**
 * @file
 * Moves the demo's events on by the days since a date.
 *
 * Open Social's demo has events around the day it was installed. The daily
 * reset puts the same ones back, so without this none would be coming up after
 * a month. It takes the date as its argument:
 *
 *   vendor/bin/drush php:script .devtools/event-dates.php -- 2027-01-31T08:00:00Z
 */

declare(strict_types=1);

use Drupal\datetime\Plugin\Field\FieldType\DateTimeItemInterface;

$utc = new \DateTimeZone(DateTimeItemInterface::STORAGE_TIMEZONE);
// @phpstan-ignore variable.undefined
$from = new \DateTimeImmutable($extra[0] ?? '', $utc);
$today = new \DateTimeImmutable('@' . \Drupal::time()->getRequestTime());
// Whole days, so an event stays at its time of day.
$days = intdiv($today->getTimestamp() - $from->getTimestamp(), 86400);
if ($days < 1) {
  echo "The events are where they were.\n";
  return;
}

$events = \Drupal::entityTypeManager()->getStorage('node')->loadByProperties(['type' => 'event']);
foreach ($events as $event) {
  foreach (['field_event_date', 'field_event_date_end'] as $name) {
    foreach ($event->get($name) as $item) {
      if ($item->value) {
        $item->value = (new \DateTimeImmutable($item->value, $utc))
          ->modify("+$days days")
          ->format(DateTimeItemInterface::DATETIME_STORAGE_FORMAT);
      }
    }
  }
  // As the demo's own content, and not as a change that somebody made.
  $event->setNewRevision(FALSE);
  $event->setSyncing(TRUE);
  $event->save();
}
printf("Moved %d events by %d days.\n", count($events), $days);
