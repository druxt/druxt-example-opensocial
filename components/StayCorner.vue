<!-- The corner of every page, where windows stay while the pages change. A phone
     has no room for their bars, so one button there says how many are open. -->
<template>
  <div class="os-corner" :class="{ 'is-listed': listed }">
    <slot />
    <button v-if="folded.length" type="button" class="button is-primary os-chip" @click="show">
      {{ folded.length }} open
    </button>
  </div>
</template>

<script>
import { mapState } from 'vuex'

export default {
  data: () => ({ listed: false }),
  computed: {
    ...mapState('stay', ['draft', 'draftOpen', 'kept', 'keptOpen']),
    folded: ({ draft, draftOpen, kept, keptOpen }) =>
      [kept && !keptOpen && 'keptOpen', draft && !draftOpen && 'draftOpen'].filter(Boolean),
  },
  watch: {
    folded() {
      this.listed = false
    },
    draftOpen(open) {
      if (open) this.only('keptOpen')
    },
    keptOpen(open) {
      if (open) this.only('draftOpen')
    },
  },
  methods: {
    /** A phone shows one window at a time. */
    only(other) {
      if (window.innerWidth <= 768) this.$store.commit('stay/set', { [other]: false })
    },
    show() {
      const [one, two] = this.folded
      if (two) this.listed = !this.listed
      else this.$store.commit('stay/set', { [one]: true })
    },
  },
}
</script>
