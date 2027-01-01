<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\Plugin\Validation\Constraint;

use Drupal\Core\DependencyInjection\ContainerInjectionInterface;
use Drupal\Core\Entity\ContentEntityInterface;
use Drupal\Core\Field\EntityReferenceFieldItemListInterface;
use Drupal\Core\Session\AccountProxyInterface;
use Drupal\group\Entity\GroupInterface;
use Drupal\opensocial_guests\Guests;
use Drupal\opensocial_guests\Spaces;
use Drupal\opensocial_guests\Text;
use Drupal\social_post\Entity\PostInterface;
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
      $long = in_array($value->getFieldDefinition($name)->getType(), ['string_long', 'text_long', 'text_with_summary'], TRUE);
      foreach ($value->get($name) as $delta => $item) {
        foreach ($this->problemsIn($item->getValue(), $long, $constraint) as $property => $problem) {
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
    if ($value instanceof PostInterface) {
      foreach ($this->audienceOf($value, $constraint) as $field => $problem) {
        $this->context->buildViolation($problem)->atPath($field)->addViolation();
      }
    }
    if (!$this->guests->mayWrite((int) $this->currentUser->id())) {
      $this->context->buildViolation($constraint->often)->addViolation();
    }
  }

  /**
   * What is wrong with where a post goes, and who reads it.
   *
   * Drupal's own form offers only what is allowed. JSON:API takes any group that
   * the writer can read, and any audience.
   */
  private function audienceOf(PostInterface $post, GuestWritingConstraint $constraint): array {
    // The numbers are Open Social's: 1 is everyone, 2 the community and 3 the
    // group.
    $audience = (string) $post->get('field_visibility')->value;
    if ($post->get('field_recipient_group')->isEmpty()) {
      return in_array($audience, ['1', '2'], TRUE) ? [] : ['field_visibility' => $constraint->audience];
    }
    $group = $post->get('field_recipient_group')->entity;
    if (!$group instanceof GroupInterface || !$group->getMember($this->currentUser) || !$group->hasPermission('add post entities in group', $this->currentUser)) {
      return ['field_recipient_group' => $constraint->group];
    }
    $name = ['1' => 'public', '2' => 'community', '3' => 'group'][$audience] ?? '';
    $allowed = array_column($group->get('field_group_allowed_visibility')->getValue(), 'value');
    return in_array($name, $allowed, TRUE) ? [] : ['field_visibility' => $constraint->audience];
  }

  /**
   * What is wrong with each part of a field that has words in it.
   */
  private function problemsIn(array $item, bool $long, GuestWritingConstraint $constraint): array {
    $problems = [];
    $formatted = array_key_exists('format', $item);
    if ($formatted && !in_array($item['format'], ['basic_html', 'plain_text'], TRUE)) {
      $problems['format'] = $constraint->plain;
    }
    foreach ($item as $property => $text) {
      if (is_string($text) && !in_array($property, ['format', 'target_id'], TRUE)) {
        $problems[$property] = $this->text->problemIn($text, $formatted, $long);
      }
    }
    return array_filter($problems);
  }

}
