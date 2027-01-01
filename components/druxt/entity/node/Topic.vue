<!-- The page of a topic, and what opens over a stream. Druxt finds this file by
     the entity's name in Drupal, and asks for what `druxt.query` lists with it.
     TRY IT: add `-reverse` to `is-flex-direction-column` below, and save. -->
<template>
  <div class="columns is-variable is-5">
    <div class="column is-8">
      <div class="os-stack">
        <article class="card os-article">
          <header class="os-top is-flex is-flex-direction-column">
            <EntityPicture :of="entity" field="field_topic_image" ratio="16 / 6" />
            <h1 class="title is-2">{{ title }}</h1>
          </header>
          <Byline :entity="entity" />
          <RichText :field="entity.attributes.body" class="is-large" />
          <p class="os-line">
            <LikeButton :entity="entity" :what="title" /><KeepButton :entity="entity" />
          </p>
          <OwnerActions v-if="own" :entity="entity" kind="topic" />
        </article>
        <Comments :entity="entity" field="field_topic_comments" />
      </div>
    </div>
    <aside class="column">
      <div class="os-stack os-side">
        <WritingNote file="components/druxt/entity/node/Topic.vue" />
        <MoreFromGroup :entity="entity" title="More from this group" />
      </div>
    </aside>
  </div>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'

export default {
  mixins: [DruxtEntityMixin, content],
  druxt: {
    query: {
      include: [
        'field_topic_image',
        'field_topic_type',
        'groups',
        'uid.profile_profiles.field_profile_image',
      ],
    },
  },
  head() {
    return { title: this.title }
  },
}
</script>
