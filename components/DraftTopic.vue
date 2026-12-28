<!-- A topic that is being written. It is in the layout, so its words stay while
     the pages change, and it goes when the topic is in Drupal. -->
<template>
  <StayWindow
    v-if="draft"
    :title="title ? `Draft: ${title}` : 'New topic'"
    :value="draftOpen"
    @input="set({ draftOpen: $event })"
    @close="close"
  >
    <ContentForm
      type="node--topic"
      short
      @titled="title = $event"
      @refused="set({ draftOpen: true })"
      @saved="saved"
    />
  </StayWindow>
</template>

<script>
import { mapMutations, mapState } from 'vuex'
import { pageOf } from '~/utils/social'

export default {
  data: () => ({ title: '' }),
  computed: mapState('stay', ['draft', 'draftOpen']),
  methods: {
    ...mapMutations('stay', ['set']),
    close() {
      this.title = ''
      this.set({ draft: false, draftOpen: false })
    },
    saved(topic) {
      this.close()
      this.set({ message: { text: 'Topic created', label: 'View', to: pageOf(topic) } })
      // The page behind may have a list that the topic belongs in.
      this.$nuxt.refresh()
    },
  },
}
</script>
