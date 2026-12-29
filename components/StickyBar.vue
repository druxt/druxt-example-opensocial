<!-- A bar that stays under the menu as the page moves. It says when it is there. -->
<template>
  <div class="os-stick" :class="{ 'is-stuck': stuck }"><slot :stuck="stuck" /></div>
</template>

<script>
export default {
  data: () => ({ stuck: false }),
  mounted() {
    this.look()
    window.addEventListener('scroll', this.look, { passive: true })
  },
  beforeDestroy() {
    window.removeEventListener('scroll', this.look)
  },
  methods: {
    look() {
      const { top } = this.$el.getBoundingClientRect()
      this.stuck = window.scrollY > 0 && top <= parseFloat(getComputedStyle(this.$el).top) + 1
    },
  },
}
</script>
