<!-- The card around anything in a stream. What was said about it opens here too. -->
<template>
  <article class="card">
    <div class="card-content os-list">
      <Byline :entity="entity" :did="did" />
      <slot />
    </div>
    <slot name="picture" />
    <Said :comments="comments" />
    <template v-if="field">
      <div class="os-foot">
        <button
          v-if="count || $store.getters['reader/writes']"
          type="button"
          class="os-more"
          :aria-expanded="String(open)"
          @click="open = !open"
        >
          {{ count ? `${count} ${count === 1 ? 'comment' : 'comments'}` : 'Comment' }}
        </button>
        <LikeButton :entity="entity" :what="entity.attributes.title" />
        <KeepButton :entity="entity" />
      </div>
      <Comments v-if="open" :entity="entity" :field="field" inline @count="said = $event" />
    </template>
    <div v-else-if="$store.state.reader.space" class="os-foot">
      <LikeButton :entity="entity" what="this post" />
      <slot name="foot" />
    </div>
  </article>
</template>

<script>
export default {
  props: {
    entity: { type: Object, required: true },
    did: { type: String, required: true },
    // A post's comments, which come with the stream.
    comments: { type: Array, default: () => [] },
    // Drupal's field of comments, for a topic or an event.
    field: { type: String, default: '' },
  },
  data: () => ({ open: false, said: null }),
  computed: {
    // Drupal's count, until the comments themselves are here.
    count: ({ entity, field, said }) =>
      said ?? ((entity.attributes[field] || {}).comment_count || 0),
  },
}
</script>
