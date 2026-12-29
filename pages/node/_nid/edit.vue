<!-- Drupal's own address for the form of a topic or an event. -->
<template>
  <FormPage :title="title">
    <ContentForm :type="entity.type" :entity="entity" @saved="$router.push(pageOf($event))">
      <NuxtLink class="button" :to="pageOf(entity)">Cancel</NuxtLink>
    </ContentForm>
  </FormPage>
</template>

<script>
import { isOwn, pageOf } from '~/utils/social'

export default {
  middleware: 'writer',
  async asyncData({ error, params, store }) {
    const route = await store.dispatch('druxtRouter/getRoute', `/node/${params.nid}`)
    const { type, uuid } = route.props || {}
    if (!uuid) return error({ statusCode: 404, message: '' })
    // A form starts from what Drupal has now, and not from a copy Druxt kept.
    const { data: entity, error: refused } = await store.dispatch('druxt/getResource', {
      type,
      id: uuid,
      bypassCache: true,
    })
    if (refused) return error(refused)
    if (!isOwn(entity, store.state.reader.uuid)) return error({ statusCode: 403, message: '' })
    return { entity }
  },
  head() {
    return { title: this.title }
  },
  computed: {
    title: ({ entity }) => (entity.type === 'node--event' ? 'Edit the event' : 'Edit the topic'),
  },
  methods: { pageOf },
}
</script>
