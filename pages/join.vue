<!-- Where an invite link leads. Opening it makes nobody a guest: the button does,
     so an app that looks at the link to show a preview leaves no account. -->
<template>
  <FormPage :title="invite ? 'You are invited' : 'Join as a guest'">
    <p v-if="refused" class="notification is-danger is-light" role="alert">{{ refused }}</p>
    <template v-if="here">
      <p>You are in this space already, as {{ reader.person.name }}.</p>
      <p class="mt-4"><NuxtLink class="button is-primary" to="/">Go to the stream</NuxtLink></p>
    </template>
    <template v-else>
      <p>
        {{
          invite
            ? 'Somebody shared their space with you. Join it to read what they write, and to write there too.'
            : 'You get a name, a picture and a space of your own to write in. Drupal asks for no email address and no password.'
        }}
      </p>
      <p class="mt-3">
        Only people with an invite link see what is in a space. It all goes at the daily reset.
      </p>
      <p v-if="reader.space" class="mt-3">You leave the space you are in as {{ first }}.</p>
      <JoinGuest class="mt-4" :invite="invite" :to="$route.query.to || '/'" />
    </template>
  </FormPage>
</template>

<script>
import { mapGetters, mapState } from 'vuex'
import { REFUSED } from '~/utils/guests'

export default {
  middleware: ({ error, store }) =>
    store.state.reader.guests || error({ statusCode: 404, message: '' }),
  data: () => ({ invite: '' }),
  head: () => ({ title: 'Join', meta: [{ name: 'robots', content: 'noindex' }] }),
  computed: {
    ...mapState(['reader']),
    ...mapGetters('reader', ['first']),
    here: ({ invite, reader: { space } }) => !!invite && !!space && space.invite === invite,
    refused: ({ $route }) =>
      $route.query.refused && (REFUSED[$route.query.refused] || REFUSED.other),
  },
  mounted() {
    // Only the browser has what is after the `#`.
    this.invite = window.location.hash.slice(1)
  },
}
</script>
