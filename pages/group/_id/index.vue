<!-- All that is in a group, newest first. -->
<template>
  <Stream v-if="stream.length" :items="stream" />
  <p v-else class="card card-content">Nothing here yet.</p>
</template>

<script>
export default {
  inheritAttrs: false,
  props: {
    events: { type: Array, required: true },
    posts: { type: Array, required: true },
    topics: { type: Array, required: true },
  },
  computed: {
    stream: ({ events, posts, topics }) =>
      [...events, ...posts, ...topics].sort((a, b) =>
        a.attributes.created < b.attributes.created ? 1 : -1
      ),
  },
}
</script>
