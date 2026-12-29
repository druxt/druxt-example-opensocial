<!-- Open Social's page of events. The view leaves out those that are over, so
     this asks for the events themselves, and puts each under its month. -->
<template>
  <Listing v-slot="{ items }" type="node--event">
    <PageHead title="Events" :count="items.length">
      <NuxtLink v-if="$store.getters['reader/writes']" class="button" to="/node/add/event"
        >Plan an event</NuxtLink
      >
      <JoinGuest v-else-if="$store.getters['reader/joins']" to="/node/add/event"
        >Join as a guest to plan one</JoinGuest
      >
    </PageHead>
    <FilterBar name="month" label="Months" every="All months" :options="monthsIn(items)" />
    <ListNote
      class="mb-5"
      match="/jsonapi/node/event"
      file="components/druxt/view/UpcomingEventsPageCommunityEvents.vue"
    />
    <section v-for="{ text, value } in monthsIn(items).filter(isShown)" :key="value" class="mb-6">
      <h2 class="title is-4 os-month">{{ text }}</h2>
      <div class="os-stack">
        <DruxtEntity
          v-for="event in items.filter((one) => monthOf(one) === text)"
          :key="event.id"
          :type="event.type"
          :value="event"
          mode="teaser"
        />
      </div>
    </section>
  </Listing>
</template>

<script>
import { DruxtViewsViewMixin } from 'druxt-views'
import { eventDates } from '~/utils/dates'

const monthOf = (event) => eventDates(event).month

export default {
  mixins: [DruxtViewsViewMixin],
  head: () => ({ title: 'Events' }),
  methods: {
    monthOf,
    monthsIn: (events) =>
      [...new Set(events.map(monthOf))].map((text) => ({
        text,
        value: text.toLowerCase().replace(' ', '-'),
      })),
    isShown({ value }) {
      const { month } = this.$route.query
      return !month || value === month
    },
  },
}
</script>
