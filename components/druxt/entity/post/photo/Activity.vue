<!-- A post with a picture. Drupal has it as a type of its own. -->
<template>
  <StreamCard :entity="entity" :comments="comments" did="posted">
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
  inheritAttrs: false,
  props: { comments: { type: Array, default: () => [] } },
}
</script>
