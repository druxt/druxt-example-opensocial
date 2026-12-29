<template>
  <FormPage title="Write a topic">
    <ContentForm type="node--topic" @saved="$router.push(pageOf($event))">
      <NuxtLink class="button" to="/all-topics">Cancel</NuxtLink>
    </ContentForm>
  </FormPage>
</template>

<script>
import { pageOf } from '~/utils/social'

export default {
  middleware: 'writer',
  head: () => ({ title: 'Write a topic' }),
  methods: { pageOf },
}
</script>
