<!-- The small card over a member's name. There is one for the whole site, in the
     layout. Druxt draws it, in the display mode `default` of the same member. -->
<template>
  <div>
    <div v-if="uuid" ref="card" popover="manual" class="os-hover" :style="place">
      <DruxtEntity :key="uuid" type="user--user" :uuid="uuid" mode="default" />
    </div>
  </div>
</template>

<script>
export default {
  data: () => ({ place: null, uuid: '' }),
  watch: { $route: 'hide' },
  mounted() {
    // A finger has no way to point, and an older browser no layer to put the card in.
    if (!window.matchMedia('(hover: hover)').matches || !HTMLElement.prototype.showPopover) return
    document.addEventListener('mouseover', this.look)
    document.addEventListener('focusin', this.look)
    document.addEventListener('keydown', this.escape, true)
  },
  beforeDestroy() {
    this.hide()
    document.removeEventListener('mouseover', this.look)
    document.removeEventListener('focusin', this.look)
    document.removeEventListener('keydown', this.escape, true)
  },
  methods: {
    look({ target }) {
      clearTimeout(this.wait)
      if (this.uuid && this.$refs.card.contains(target)) return
      // PersonName.vue puts the member's UUID on the link.
      const name = target.closest && target.closest('[data-member]')
      if (name) this.wait = setTimeout(() => this.show(name), 400)
      // Time for the pointer to reach the card itself.
      else if (this.uuid) this.wait = setTimeout(this.hide, 150)
    },
    async show(name) {
      if (!name.isConnected) return
      const { bottom, left, top } = name.getBoundingClientRect()
      const x = `${Math.max(8, Math.min(left, window.innerWidth - 336))}px`
      this.place =
        bottom + 200 < window.innerHeight
          ? { left: x, top: `${bottom}px` }
          : { left: x, bottom: `${window.innerHeight - top}px` }
      this.uuid = name.dataset.member
      await this.$nextTick()
      if (this.$refs.card && !this.$refs.card.matches(':popover-open')) this.$refs.card.showPopover()
    },
    hide() {
      clearTimeout(this.wait)
      this.uuid = ''
    },
    /** The first Escape is for the card, and the next for what is under it. */
    escape(event) {
      if (event.key !== 'Escape' || !this.uuid) return
      event.preventDefault()
      this.hide()
    },
  },
}
</script>
