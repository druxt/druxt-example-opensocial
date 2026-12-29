<!-- A topic in a stream. The page of a topic is ../Topic.vue. -->
<template>
  <StreamCard :entity="entity" did="wrote a topic" field="field_topic_comments">
    <h2 class="title is-4 mb-0">
      <NuxtLink :to="to">{{ title }}</NuxtLink>
    </h2>
    <p class="os-body">{{ summary }}</p>
    <template #picture><EntityPicture :of="entity" field="field_topic_image" /></template>
  </StreamCard>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'

export default { mixins: [DruxtEntityMixin, content] }
</script>
