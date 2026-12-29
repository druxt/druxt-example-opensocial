<!-- A topic in a short list beside the page. -->
<template>
  <NuxtLink class="os-row" :to="to">
    <EntityPicture class="os-thumb" :of="entity" field="field_topic_image" ratio="72 / 56" />
    <span>
      <span class="os-name">{{ title }}</span
      ><br /><span class="os-meta">{{ author.name }}</span>
    </span>
  </NuxtLink>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'

export default {
  mixins: [DruxtEntityMixin, content],
  druxt: { query: { include: ['field_topic_image', 'uid'] } },
}
</script>
