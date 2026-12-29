<!-- A group as a card in a list. -->
<template>
  <article class="card is-tall">
    <EntityPicture :of="entity" field="field_group_image" />
    <div class="card-content">
      <h2 class="title is-4 mb-3">
        <NuxtLink :to="`/group/${entity.attributes.drupal_internal__id}`">{{
          entity.attributes.label
        }}</NuxtLink>
      </h2>
      <p class="os-body mb-4">{{ text }}</p>
      <Visibility :of="entity" what="this group" />
    </div>
  </article>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import { excerpt } from '~/utils/social'

export default {
  mixins: [DruxtEntityMixin],
  computed: {
    text: ({ entity }) => excerpt(entity.attributes.field_group_description, 180),
  },
}
</script>
