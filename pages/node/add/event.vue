<template>
  <FormPage title="Plan an event">
    <ContentForm type="node--event" @saved="$router.push(pageOf($event))">
      <NuxtLink class="button" to="/community-events">Cancel</NuxtLink>
    </ContentForm>
  </FormPage>
</template>

<script>
import { pageOf } from '~/utils/social'

export default {
  middleware: 'writer',
  head: () => ({ title: 'Plan an event' }),
  methods: { pageOf },
}
</script>
