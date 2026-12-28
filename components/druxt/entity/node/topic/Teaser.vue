<!-- A topic as a card in a list.
     TRY IT: change `is-5` in the title below to `is-3`, and save. -->
<template>
  <article class="card is-tall">
    <EntityPicture :of="entity" field="field_topic_image" />
    <div class="card-content">
      <p class="os-line">
        <span class="os-meta">{{ kind }}</span>
        <Visibility :of="entity" />
      </p>
      <h2 class="title is-5 mt-1 mb-3">
        <NuxtLink :to="to">{{ title }}</NuxtLink>
      </h2>
      <p class="is-flex is-align-items-center" style="gap: 0.5rem">
        <Face v-bind="author" :size="24" /><span class="os-meta">{{ author.name }}</span>
      </p>
      <KeepButton :entity="entity" />
    </div>
  </article>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'
import { firstOf } from '~/utils/social'

export default {
  mixins: [DruxtEntityMixin, content],
  druxt: {
    query: {
      include: [
        'field_topic_image',
        'field_topic_type',
        'uid.profile_profiles.field_profile_image',
      ],
    },
  },
  computed: {
    kind: ({ entity }) =>
      (firstOf(entity, 'field_topic_type') || { attributes: {} }).attributes.name,
  },
}
</script>
