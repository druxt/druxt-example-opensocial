<!-- An event as a card in a list. -->
<template>
  <article class="card">
    <div class="card-content is-flex" style="gap: 1.25rem">
      <EventDate :event="entity" size="medium" />
      <div style="min-width: 0">
        <h3 class="title is-4 mb-1">
          <NuxtLink :to="to">{{ title }}</NuxtLink>
        </h3>
        <p class="os-line mb-3">
          <span class="os-meta">{{ when }}</span>
          <Visibility :of="entity" />
        </p>
        <p class="os-body">{{ summary }}</p>
        <KeepButton :entity="entity" />
      </div>
    </div>
  </article>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'
import { eventDates } from '~/utils/dates'

export default {
  mixins: [DruxtEntityMixin, content],
  computed: {
    when: ({ entity }) => {
      const { field_event_address: address, field_event_location: place } = entity.attributes
      return [eventDates(entity).short, place, (address || {}).locality].filter(Boolean).join(', ')
    },
  },
}
</script>
