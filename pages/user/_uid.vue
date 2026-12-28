<!-- A member's page. Drupal's router leaves members out, so this has their
     addresses, and Druxt draws the member through their wrapper. -->
<template>
  <DruxtEntity type="user--user" :uuid="uuid" mode="full" />
</template>

<script>
export default {
  middleware: 'member',
  async asyncData({ $druxt, error, params }) {
    const query = `filter[drupal_internal__uid]=${encodeURIComponent(params.uid)}`
    const { data } = await $druxt.getCollection('user--user', query)
    return data.length ? { uuid: data[0].id } : error({ statusCode: 404, message: '' })
  },
}
</script>
