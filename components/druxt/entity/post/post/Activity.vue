<!-- A post in a stream. Druxt finds this file by the entity's name in Drupal. -->
<template>
  <StreamCard :entity="entity" :comments="commentsOn(entity.id)" did="posted">
    <RichText :field="entity.attributes.field_post" />
  </StreamCard>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'

export default {
  mixins: [DruxtEntityMixin],
  inject: { commentsOn: { default: () => () => [] } },
}
</script>
