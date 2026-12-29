<!-- The page for an address Drupal does not know, or does not let this reader
     open. It does not say which: that something is there is news too. -->
<template>
  <div>
    <div class="columns is-centered">
      <div class="column is-7-desktop">
        <div class="card">
          <div class="card-content p-5">
            <h1 class="title is-2 mb-4">{{ title }}</h1>
            <p class="is-size-5 mb-5">
              {{
                missing
                  ? 'There is no page here, or it is not one you can read.'
                  : 'Drupal did not answer. Try again in a moment.'
              }}
            </p>
            <div class="buttons">
              <NuxtLink class="button is-primary" to="/">Go to the home page</NuxtLink>
              <NuxtLink v-if="!$store.state.reader.uuid" class="button" to="/user/login"
                >Log in</NuxtLink
              >
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  props: { error: { type: Object, default: () => ({}) } },
  head() {
    return { title: this.title }
  },
  computed: {
    // Decoupled Router answers 500 for a page the reader may not open.
    missing: ({ error }) =>
      error.statusCode < 500 || /Unable to build route URL/.test(error.message),
    title: ({ missing }) => (missing ? 'Page not found' : 'Something went wrong'),
  },
}
</script>
