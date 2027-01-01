<!-- A post in a stream. Druxt finds this file by the entity's name in Drupal. -->
<template>
  <StreamCard :entity="entity" :comments="commentsOn(entity.id)" did="posted">
    <RichText :field="entity.attributes.field_post" />
    <template v-if="own" #foot>
      <button type="button" class="os-keep" @click="remove">Delete this post</button>
    </template>
  </StreamCard>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'
import { reasonOf } from '~/utils/writing'

export default {
  mixins: [DruxtEntityMixin, content],
  inject: { commentsOn: { default: () => () => [] } },
  methods: {
    async remove() {
      const say = (message) => this.$store.commit('stay/set', { message })
      try {
        await this.$remove(this.entity)
        say({ text: 'Post deleted' })
        this.$nuxt.refresh()
      } catch (error) {
        say({
          text: `Post not deleted. ${reasonOf((error.response || {}).data)}`,
          failed: true,
        })
      }
    },
  },
}
</script>
