<!-- The day an event starts, as a leaf of a calendar. The full date is in the
     words beside it. -->
<template>
  <span class="os-date" :class="size && `is-${size}`"
    ><span>{{ dates.month.slice(0, 3) }}</span
    ><b>{{ dates.day }}</b></span
  >
</template>

<script>
import { eventDates } from '~/utils/dates'

export default {
  props: {
    event: { type: Object, required: true },
    size: { type: String, default: '' },
  },
  computed: { dates: ({ event }) => eventDates(event) },
}
</script>
