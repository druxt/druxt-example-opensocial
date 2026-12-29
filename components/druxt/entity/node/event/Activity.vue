<!-- An event in a stream. The page of an event is ../Event.vue. -->
<template>
  <StreamCard :entity="entity" did="planned an event" field="field_event_comments">
    <div class="os-row">
      <EventDate :event="entity" size="medium" />
      <div>
        <h2 class="title is-4 mb-1">
          <NuxtLink :to="to">{{ title }}</NuxtLink>
        </h2>
        <p class="os-meta">{{ when }}</p>
      </div>
    </div>
    <p class="os-body">{{ summary }}</p>
    <template #picture><EntityPicture :of="entity" field="field_event_image" /></template>
  </StreamCard>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'
import { eventDates } from '~/utils/dates'

export default {
  mixins: [DruxtEntityMixin, content],
  computed: { when: ({ entity }) => eventDates(entity).short },
}
</script>
