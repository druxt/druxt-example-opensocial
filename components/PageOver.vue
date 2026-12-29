<!-- Opens a topic or an event over the page it is linked from. DruxtRouter draws
     what Drupal has at a path, so the same wrapper draws it here and on a page
     of its own. The address is the topic's: a reload gives the whole page, and
     Back gives the stream, just where it was. -->
<template>
  <div>
    <div :inert="path ? 'inert' : null" @click.capture="open"><slot /></div>
    <div v-if="path" class="os-over" @click.self="back">
      <div
        ref="panel"
        class="os-panel"
        role="dialog"
        :aria-label="label"
        tabindex="-1"
        @click.capture="leave"
      >
        <div class="os-panel-bar">
          <a class="os-name" :href="path">Open as a page</a>
          <button type="button" class="delete is-medium" aria-label="Close" @click="back" />
        </div>
        <DruxtRouter :path="path" />
        <DruxtExampleNote
          class="mt-5"
          title="The stream is still there, under this."
          body="One line draws it: DruxtRouter with a path. Close it, and you are where you were."
          file="components/PageOver.vue"
        />
      </div>
    </div>
  </div>
</template>

<script>
export default {
  data: () => ({ path: '' }),
  computed: {
    label: ({ $store, path }) => ($store.state.druxtRouter.routes[path] || {}).label,
  },
  watch: {
    // A link in it went to another page.
    $route() {
      this.path = ''
    },
    // It is kept open in the corner now, so this can go.
    '$store.state.stay.kept'(kept) {
      if (kept && kept.to === this.path) this.back()
    },
    path(path) {
      document.documentElement.classList.toggle('is-clipped', !!path)
    },
  },
  mounted() {
    window.addEventListener('popstate', this.close)
    window.addEventListener('keydown', this.escape)
  },
  beforeDestroy() {
    window.removeEventListener('popstate', this.close)
    window.removeEventListener('keydown', this.escape)
    document.documentElement.classList.remove('is-clipped')
  },
  methods: {
    async open(event) {
      const { path } = this.$links.clicked(event) || {}
      if (!/^\/node\/\d+$/.test(path) || /^\/node\//.test(this.$route.path)) return
      event.preventDefault()
      this.opener = event.target.closest('a')
      window.history.pushState({ key: String(Date.now()) }, '', path)
      await this.$smooth(() => (this.path = path), { to: path })
      if (this.$refs.panel) this.$refs.panel.focus()
    },
    /** The panel is a step in the browser's history, so closing it is a step back. */
    back() {
      window.history.back()
    },
    async close() {
      const { opener, path } = this
      if (!path) return
      await this.$smooth(() => (this.path = ''), { from: path })
      const elsewhere = document.activeElement.closest('.os-corner')
      if (opener && !elsewhere) opener.focus({ preventScroll: true })
    },
    escape({ defaultPrevented, key }) {
      if (this.path && key === 'Escape' && !defaultPrevented) this.back()
    },
    /** A link to the page that is under this only has to close it. */
    leave(event) {
      const { path } = this.$links.clicked(event) || {}
      if (path !== this.$route.path) return
      event.preventDefault()
      this.back()
    },
  },
}
</script>
