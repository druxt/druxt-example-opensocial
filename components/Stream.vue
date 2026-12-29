<!-- A stream of posts, topics and events, ten at a time. Each is a DruxtEntity
     in the display mode `activity`, and its wrapper draws the card. -->
<template>
  <div class="os-stack">
    <DruxtEntity
      v-for="item in items.slice(0, shown)"
      :key="item.id"
      :type="item.type"
      :value="item"
      mode="activity"
    />
    <button
      v-if="items.length > shown"
      type="button"
      class="button is-fullwidth"
      @click="$store.commit('stream/more')"
    >
      Show more
    </button>
  </div>
</template>

<script>
import { mapState } from 'vuex'
import { commentsOn } from '~/utils/social'

export default {
  // The wrapper of a post draws what was said about it. A prop of the wrapper's
  // own, given to DruxtEntity, would be an attribute in the page as well.
  provide() {
    return { commentsOn: (id) => commentsOn(this.comments, id) }
  },
  props: { items: { type: Array, required: true } },
  data: () => ({ comments: [] }),
  // What was said about the posts. A topic or an event asks for its own when opened.
  async fetch() {
    this.comments = await this.$list('comment--post_comment')
  },
  // In the store, so that Back finds the stream as long as it was.
  computed: mapState('stream', ['shown']),
}
</script>
