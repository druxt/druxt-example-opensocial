<!-- Keeps a topic or an event open while the reader goes on. KeptItem.vue has it then. -->
<template>
  <button type="button" class="os-keep" :aria-label="`Keep open: ${title}`" @click="keep">
    <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 4h12v10H3zM9.5 9H15" /></svg>Keep open
  </button>
</template>

<script>
import { pageOf } from '~/utils/social'

export default {
  props: { entity: { type: Object, required: true } },
  computed: { title: ({ entity }) => entity.attributes.title },
  methods: {
    keep() {
      const { id, type } = this.entity
      const kept = { id, type, title: this.title, to: pageOf(this.entity) }
      this.$store.commit('stay/set', { kept, keptOpen: true })
    },
  },
}
</script>
