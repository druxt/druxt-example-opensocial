<!-- Likes a thing, and takes the like back. Only a guest can: nobody else has the
     button, and the mock has no guests. -->
<template>
  <button
    v-if="$store.state.reader.space"
    type="button"
    class="os-keep os-like"
    :aria-pressed="String(likes.mine)"
    :aria-label="`Like ${what}, ${likes.count} ${likes.count === 1 ? 'like' : 'likes'}`"
    @click="$store.dispatch('likes/toggle', entity)"
  >
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path
        d="M9 15C1.5 10 2.6 3.6 6 3.6c1.6 0 2.5 1 3 2 .5-1 1.4-2 3-2 3.4 0 4.5 6.4-3 11.4z"
      /></svg
    >Like <span v-if="likes.count">{{ likes.count }}</span>
  </button>
</template>

<script>
export default {
  props: {
    entity: { type: Object, required: true },
    // What it is, for who only hears the button: a title, or "this post".
    what: { type: String, required: true },
  },
  computed: { likes: ({ $store, entity }) => $store.getters['likes/on'](entity.id) },
}
</script>
