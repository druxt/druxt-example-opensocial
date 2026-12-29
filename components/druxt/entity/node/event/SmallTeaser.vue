<!-- An event in a short list beside the page: the day, the name and the town. -->
<template>
  <NuxtLink class="os-row" :to="to">
    <EventDate :event="entity" />
    <span>
      <span class="os-name">{{ title }}</span
      ><br /><span class="os-meta">{{ town }}</span>
    </span>
  </NuxtLink>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'

export default {
  mixins: [DruxtEntityMixin, content],
  computed: {
    town: ({ entity: { attributes } }) =>
      (attributes.field_event_address || {}).locality || attributes.field_event_location,
  },
}
</script>
