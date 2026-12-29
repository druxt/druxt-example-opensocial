<template>
  <TopicGrid v-if="topics.length" :topics="topics" />
  <p v-else class="card card-content">No topics yet.</p>
</template>

<script>
export default {
  inheritAttrs: false,
  props: { topics: { type: Array, required: true } },
}
</script>
