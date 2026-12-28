<!-- What others said about a post: the first two, and the rest when asked for. -->
<template>
  <div v-if="said.length" class="os-said">
    <div
      v-for="{ id, person, text } in open ? said : said.slice(0, 2)"
      :key="id"
      class="os-comment"
    >
      <Face v-bind="person" :size="36" />
      <p class="os-body"><PersonName :person="person" /><br />{{ text }}</p>
    </div>
    <button v-if="said.length > 2 && !open" type="button" class="os-more" @click="open = true">
      Show all {{ said.length }} comments
    </button>
  </div>
</template>

<script>
import { authorOf, excerpt } from '~/utils/social'

export default {
  props: { comments: { type: Array, default: () => [] } },
  data: () => ({ open: false }),
  computed: {
    said: ({ comments }) =>
      comments.map((comment) => ({
        id: comment.id,
        person: authorOf(comment) || { name: 'A member' },
        text: excerpt(comment.attributes.field_comment_body, 160),
      })),
  },
}
</script>
