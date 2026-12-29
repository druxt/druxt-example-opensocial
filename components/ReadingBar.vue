<!-- A slim bar on the page of a topic or an event. It comes when the title has
     gone: the title again, how far down the page is, and a way to the comments. -->
<template>
  <div v-if="title" class="os-reading" :class="{ 'is-shown': shown }">
    <div class="container os-nav">
      <span class="os-name">{{ title }}</span>
      <a class="button is-small" href="#comments">Comments</a>
    </div>
    <span class="os-progress" :style="{ transform: `scaleX(${read})` }" />
  </div>
</template>

<script>
export default {
  data: () => ({ read: 0, shown: false }),
  // What Druxt's router knows of this page, from Drupal.
  computed: {
    title: ({ $route, $store }) => {
      const { label, props } = $store.state.druxtRouter.routes[$route.path] || {}
      return /^node--/.test((props || {}).type) ? label : ''
    },
  },
  mounted() {
    this.look()
    window.addEventListener('scroll', this.look, { passive: true })
  },
  beforeDestroy() {
    window.removeEventListener('scroll', this.look)
  },
  methods: {
    look() {
      const most = document.documentElement.scrollHeight - window.innerHeight
      this.read = most > 0 ? Math.min(1, window.scrollY / most) : 0
      this.shown = window.scrollY > 320
    },
  },
}
</script>
