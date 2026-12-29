<!-- A small window in the corner of every page. It folds to its bar, and what is
     in it stays as it was. It has a way to close it when someone listens. -->
<template>
  <section class="card os-win" :class="{ 'is-shut': !open }" :aria-label="title">
    <header class="card-header">
      <button
        ref="bar"
        type="button"
        class="card-header-title"
        :aria-expanded="String(open)"
        @click="fold"
      >
        <span>{{ title }}</span>
        <svg viewBox="0 0 18 18" aria-hidden="true">
          <path :d="open ? 'M4 13h10' : 'M4.5 11L9 6.5l4.5 4.5'" />
        </svg>
      </button>
      <button
        v-if="$listeners.close"
        type="button"
        class="card-header-icon"
        aria-label="Close"
        @click="$emit('close')"
      >
        <span class="delete" />
      </button>
    </header>
    <div v-show="open" class="card-content"><slot /></div>
  </section>
</template>

<script>
export default {
  props: {
    title: { type: String, required: true },
    // Whether it is open.
    value: { type: Boolean, default: true },
  },
  data: ({ value }) => ({ open: value }),
  watch: {
    value(value) {
      this.open = value
      if (value) this.enter()
    },
  },
  created() {
    if (process.client) this.opener = document.activeElement
  },
  mounted() {
    // One that was there with the page has not been asked for just now.
    if (this.open && this.$listeners.close) this.enter()
  },
  beforeDestroy() {
    // Only when the keyboard was in here: it is nowhere once its button has gone.
    if (document.activeElement !== document.body) return
    const back = this.opener.isConnected ? this.opener : document.querySelector('main')
    this.$nextTick(() => back.focus({ preventScroll: true }))
  },
  methods: {
    /** Brings the keyboard here, unless it is in here already. */
    async enter() {
      await this.$nextTick()
      if (!this.$el.contains(document.activeElement)) this.$refs.bar.focus()
    },
    async fold() {
      this.open = !this.open
      this.$emit('input', this.open)
      await this.$nextTick()
      // A phone hides what is folded, and has a button for it.
      const chip = document.querySelector('.os-chip')
      if (chip && !this.$refs.bar.offsetParent) chip.focus()
    },
  },
}
</script>
