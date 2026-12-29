<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Plugin\Validation\Constraint;

use Drupal\Core\DependencyInjection\ContainerInjectionInterface;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\Field\EntityReferenceFieldItemListInterface;
use Drupal\Core\Session\AccountProxyInterface;
use Drupal\opensocial_guests\Guests;
use Drupal\opensocial_guests\Spaces;
use Drupal\opensocial_guests\Text;
use Symfony\Component\DependencyInjection\ContainerInterface;
use Symfony\Component\Validator\Constraint;
use Symfony\Component\Validator\ConstraintValidator;

/**
 * Checks what a guest saves.
 */
final class GuestWritingConstraintValidator extends ConstraintValidator implements ContainerInjectionInterface {

  public function __construct(
    private readonly AccountProxyInterface $currentUser,
    private readonly Guests $guests,
    private readonly Spaces $spaces,
    private readonly Text $text,
  ) {}

  /**
   * {@inheritdoc}
   */
  public static function create(ContainerInterface $container): self {
    return new self(
      $container->get('current_user'),
      $container->get(Guests::class),
      $container->get(Spaces::class),
      $container->get(Text::class),
    );
  }

  /**
   * {@inheritdoc}
   */
  public function validate(mixed $value, Constraint $constraint): void {
    assert($constraint instanceof GuestWritingConstraint);
    if (!$value instanceof ContentEntityInterface || !$this->spaces->isGuest()) {
      return;
    }
    foreach ($this->guests->fieldsOf($value->getEntityTypeId(), $value->bundle()) as $name) {
      if (!$value->hasField($name)) {
        continue;
      }
      foreach ($value->get($name) as $delta => $item) {
        foreach ($this->problemsIn($item->getValue(), $constraint) as $property => $problem) {
          $this->context->buildViolation($problem)->atPath("$name.$delta.$property")->addViolation();
        }
      }
      $items = $value->get($name);
      if ($items instanceof EntityReferenceFieldItemListInterface) {
        foreach ($items->referencedEntities() as $delta => $target) {
          if ($target instanceof ContentEntityInterface && !$target->access('view', $this->currentUser)) {
            $this->context->buildViolation($constraint->missing)->atPath("$name.$delta")->addViolation();
          }
        }
      }
    }
    if (!$this->guests->mayWrite((int) $this->currentUser->id())) {
      $this->context->buildViolation($constraint->often)->addViolation();
    }
  }

  /**
   * What is wrong with each part of a field that has words in it.
   */
  private function problemsIn(array $item, GuestWritingConstraint $constraint): array {
    $problems = [];
    $formatted = array_key_exists('format', $item);
    if ($formatted && !in_array($item['format'], ['basic_html', 'plain_text'], TRUE)) {
      $problems['format'] = $constraint->plain;
    }
    foreach ($item as $property => $text) {
      if (is_string($text) && !in_array($property, ['format', 'target_id'], TRUE)) {
        $problems[$property] = $this->text->problemIn($text, $formatted);
      }
    }
    return array_filter($problems);
  }

}
