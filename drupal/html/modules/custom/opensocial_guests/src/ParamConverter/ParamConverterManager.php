<?php

declare(strict_types=1);

namespace Drupal\opensocial_guests\ParamConverter;

use Drupal\Core\Entity\ContentEntityTypeInterface;
use Drupal\Core\Entity\EntityInterface;
use Drupal\Core\Entity\EntityTypeManagerInterface;
use Drupal\Core\ParamConverter\ParamConverterManager as CoreParamConverterManager;
use Drupal\Core\ParamConverter\ParamNotConvertedException;
use Drupal\Core\Routing\RouteObjectInterface;
use Drupal\opensocial_guests\Spaces;

/**
 * Answers for what is in another space as Drupal does for what is not there.
 *
 * Access alone would say 403, which tells that there is something. Every route
 * gets its entities here, and so does the router that the site asks.
 */
final class ParamConverterManager extends CoreParamConverterManager {

  /**
   * What knows the spaces.
   */
  private Spaces $spaces;

  /**
   * What loads what a path names.
   */
  private EntityTypeManagerInterface $entityTypeManager;

  /**
   * Sets what this has beside Drupal's own.
   */
  public function setGuests(Spaces $spaces, EntityTypeManagerInterface $entity_type_manager): void {
    $this->spaces = $spaces;
    $this->entityTypeManager = $entity_type_manager;
  }

  /**
   * {@inheritdoc}
   */
  public function convert(array $defaults) {
    $converted = parent::convert($defaults);
    foreach ($converted as $name => $value) {
      if (!$this->isThere((string) $name, $value)) {
        $route = $defaults[RouteObjectInterface::ROUTE_NAME];
        // The words are the ones core has for it.
        throw new ParamNotConvertedException(sprintf('The "%s" parameter was not converted for the path "%s" (route name: "%s")', $name, $defaults[RouteObjectInterface::ROUTE_OBJECT]->getPath(), $route), 0, NULL, $route, [$name => $defaults[$name]]);
      }
    }
    return $converted;
  }

  /**
   * Whether what a path names is there for the reader.
   *
   * A view has only the number, in a parameter with the name of the type.
   */
  private function isThere(string $name, mixed $value): bool {
    if (is_string($value) && ctype_digit($value) && $this->entityTypeManager->getDefinition($name, FALSE) instanceof ContentEntityTypeInterface) {
      $value = $this->entityTypeManager->getStorage($name)->load($value);
      return $value && !$this->spaces->hides($value);
    }
    return !$value instanceof EntityInterface || !$this->spaces->hides($value);
  }

}
