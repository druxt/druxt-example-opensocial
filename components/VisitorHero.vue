<!-- Open Social's welcome to a visitor: a block of its own, from Drupal. -->
<template>
  <div><DruxtEntity v-if="hero" :type="hero.type" :uuid="hero.id" /></div>
</template>

<script>
export default {
  data: () => ({ hero: null }),
  async fetch() {
    const { data } = await this.$store.dispatch('druxt/getCollection', {
      type: 'block_content--hero_call_to_action_block',
    })
    const [{ id, type }] = data
    this.hero = { id, type }
  },
}
</script>
