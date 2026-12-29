<!-- What happens to the words a member writes. -->
<template>
  <DruxtExampleNote
    :title="
      writes
        ? 'Your comment goes to Drupal.'
        : `Drupal keeps the writing for ${joins ? 'guests' : 'members'}.`
    "
    :body="
      writes
        ? `Druxt sends it as ${first}, over JSON:API. ${first} can change it and delete it again, but nobody else’s.`
        : `${joins ? 'Join as a guest' : 'Read as a member'}, and this page has a form for a comment.`
    "
    match="/jsonapi/comment/comment"
    :file="file"
  />
</template>

<script>
import { mapGetters } from 'vuex'

export default {
  props: { file: { type: String, required: true } },
  computed: mapGetters('reader', ['first', 'joins', 'writes']),
}
</script>
