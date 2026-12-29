<!-- A post with a picture. Drupal has it as a type of its own. -->
<template>
  <StreamCard :entity="entity" :comments="commentsOn(entity.id)" did="posted">
    <RichText :field="entity.attributes.field_post" />
    <template #picture>
      <EntityPicture :of="entity" field="field_post_image" ratio="16 / 8" />
    </template>
  </StreamCard>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'

export default {
  mixins: [DruxtEntityMixin],
  inject: { commentsOn: { default: () => () => [] } },
}
</script>
