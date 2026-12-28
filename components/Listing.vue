<!-- Asks Drupal for a list, and gives what it returned to the slot. The view
     wrappers use it: a wrapper takes the view's own rows without drawing them,
     and Nuxt can't hand such a component what it fetched on the server. -->
<template>
  <div><slot :items="items" /></div>
</template>

<script>
export default {
  props: { type: { type: String, required: true } },
  data: () => ({ items: [] }),
  async fetch() {
    this.items = await this.$list(this.type)
  },
}
</script>
