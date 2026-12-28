<!-- The day of an event, its dates in words, and its times. -->
<template>
  <div class="os-row">
    <EventDate :event="event" />
    <p>
      <span class="os-name">{{ dates.short }}</span
      ><br />{{ dates.hours }}
    </p>
  </div>
</template>

<script>
import { eventDates } from '~/utils/dates'

export default {
  props: { event: { type: Object, required: true } },
  computed: { dates: ({ event }) => eventDates(event) },
}
</script>
