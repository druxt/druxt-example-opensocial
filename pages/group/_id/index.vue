<!-- All that is in a group, newest first. -->
<template>
  <div class="os-stack">
    <Composer v-if="$store.state.reader.space && belongs()" :group="group" />
    <Stream v-if="stream.length" :items="stream" />
    <p v-else class="card card-content">Nothing here yet.</p>
  </div>
</template>

<script>
export default {
  // From pages/group/_id.vue: whether the reader is a member.
  inject: ['belongs'],
  inheritAttrs: false,
  props: {
    events: { type: Array, required: true },
    group: { type: Object, required: true },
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
