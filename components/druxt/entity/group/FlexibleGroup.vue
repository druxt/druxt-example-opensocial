<!-- The top of a group's page: what it is, and who can read it. -->
<template>
  <header class="card os-top">
    <div class="columns is-gapless">
      <div class="column is-5">
        <EntityPicture :of="entity" field="field_group_image" ratio="16 / 9" />
      </div>
      <div class="column">
        <div class="p-5">
          <h1 class="title is-3 mb-3">{{ entity.attributes.label }}</h1>
          <RichText :field="entity.attributes.field_group_description" class="mb-5" />
          <p class="os-line">
            <Visibility :of="entity" what="this group" />
            <span v-if="belongs()" class="os-see">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg>You
              are a member
            </span>
          </p>
          <JoinGroup class="mt-4" :group="entity" :member="belongs()" />
        </div>
      </div>
    </div>
  </header>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'

export default {
  mixins: [DruxtEntityMixin],
  inject: { belongs: { default: () => () => false } },
}
</script>
