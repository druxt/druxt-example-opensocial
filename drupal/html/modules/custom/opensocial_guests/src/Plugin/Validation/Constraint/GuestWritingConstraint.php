<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Plugin\Validation\Constraint;

use Drupal\Core\StringTranslation\TranslatableMarkup;
use Drupal\Core\Validation\Attribute\Constraint;
use Symfony\Component\Validator\Constraint as SymfonyConstraint;

/**
 * Holds what a guest saves to the rules for guests.
 */
#[Constraint(
  id: 'GuestWriting',
  label: new TranslatableMarkup('What a guest writes'),
  type: 'entity',
)]
final class GuestWritingConstraint extends SymfonyConstraint {

  /**
   * What a guest who writes too fast is told.
   */
  public string $often = 'That was a lot at once. Wait a few minutes, then try again.';

  /**
   * What a guest who points at something they can't see is told.
   */
  public string $missing = 'There is nothing here to write on.';

  /**
   * What a guest who sends a format or a field of their own is told.
   */
  public string $plain = 'Write plain text.';

}
