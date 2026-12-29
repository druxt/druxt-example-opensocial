<!-- How a page of a list is made: the same for each of Open Social's lists. -->
<template>
  <DruxtExampleNote
    :match="match"
    :file="file"
    title="Drupal makes this list for whoever asks."
    :body="body"
  />
</template>

<script>
export default {
  props: {
    match: { type: String, required: true },
    file: { type: String, required: true },
    body: {
      type: String,
      default:
        'In Drupal this page is a view, and Druxt finds the file that draws it by the view’s name. Choose another reader in the bar, and the same request returns another list.',
    },
  },
}
</script>
