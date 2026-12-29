<!-- What Drupal gave this reader. The numbers are of what it returned. -->
<template>
  <DruxtExampleNote :title="title" :body="body" :match="match" file="pages/index.vue" />
</template>

<script>
import { mapGetters, mapState } from 'vuex'
import { visibilityOf } from '~/utils/social'

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`

export default {
  props: {
    // The topics and events, and the posts.
    content: { type: Array, required: true },
    posts: { type: Array, required: true },
  },
  computed: {
    ...mapState(['reader']),
    ...mapGetters('reader', ['first']),
    match: () => '/jsonapi/post/post',
    title: ({ first }) =>
      first ? `Drupal decides what ${first} reads.` : 'A visitor reads the public content.',
    body: ({ content, first, posts }) => {
      const both = `${count(content.length, 'topic or event', 'topics and events')} and ${count(
        posts.length,
        'post',
        'posts'
      )}`
      const closed = [...content, ...posts].filter((item) => visibilityOf(item) === 'group').length
      if (!first)
        return `Drupal returns ${both}. Choose a member in the bar, and the same requests return more.`
      return closed
        ? `It returns ${both}. ${closed} of them are for a group’s members only.`
        : `It returns ${both}. None of them is closed to the community. Read as the board member, and the same requests return more.`
    },
  },
}
</script>
