<!-- A member's page. Drupal's router leaves members out, so this has their
     addresses, and Druxt draws the member through their wrapper. -->
<template>
  <DruxtEntity type="user--user" :uuid="uuid" mode="full" />
</template>

<script>
export default {
  middleware: 'member',
  async asyncData({ error, params, store }) {
    const { data } = await store.dispatch('druxt/getCollection', {
      type: 'user--user',
      query: `filter[drupal_internal__uid]=${encodeURIComponent(params.uid)}`,
    })
    return data.length ? { uuid: data[0].id } : error({ statusCode: 404, message: '' })
  },
}
</script>
