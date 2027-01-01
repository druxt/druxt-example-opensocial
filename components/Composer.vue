<!-- Starts a topic from the stream, and for a guest a post as well. The form for a
     topic opens in the corner: DraftTopic.vue. -->
<template>
  <section class="card card-content" :aria-label="reader.space ? 'Write something' : null">
    <WritePost v-if="reader.space" :group="group">
      <WriteTopic v-if="!group" class="button">Start a topic</WriteTopic>
    </WritePost>
    <WriteTopic v-else class="os-row os-start">
      <Face v-bind="reader.person" :size="44" />
      <span class="input">Start a topic</span>
    </WriteTopic>
  </section>
</template>

<script>
import { mapState } from 'vuex'

export default {
  props: {
    // The group to write in. It is the home stream without one.
    group: { type: Object, default: null },
  },
  computed: mapState(['reader']),
}
</script>
