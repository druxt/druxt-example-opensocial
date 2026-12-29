<!-- What others said about a post: the first two, and the rest when asked for. -->
<template>
  <div v-if="said.length" class="os-said">
    <div
      v-for="{ comment, person, text } in open ? said : said.slice(0, 2)"
      :key="comment.id"
      class="os-comment"
    >
      <Face v-bind="person" :size="36" />
      <div>
        <p class="os-body"><PersonName :person="person" /><br />{{ text }}</p>
        <LikeButton :entity="comment" :what="`the comment of ${person.name}`" />
      </div>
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
        comment,
        person: authorOf(comment) || { name: 'A member' },
        text: excerpt(comment.attributes.field_comment_body, 160),
      })),
  },
}
</script>
