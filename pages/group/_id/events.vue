<template>
  <div v-if="events.length" class="os-stack">
    <DruxtEntity
      v-for="event in events"
      :key="event.id"
      :type="event.type"
      :value="event"
      mode="teaser"
    />
  </div>
  <p v-else class="card card-content">No events yet.</p>
</template>

<script>
export default {
  inheritAttrs: false,
  props: { events: { type: Array, required: true } },
}
</script>
