<!-- Where an invite link leads. Opening it makes nobody a guest: the button does,
     so an app that looks at the link to show a preview leaves no account.
     The invite is after the `#`, which only a script can read. Until one has, the
     button is off, or it would make a space of their own for who has an invite.
     `own` in the address says that there is none. -->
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
      <!-- eslint-disable-next-line vue/no-v-html -- Words of this file's own. -->
      <noscript v-html="unread" />
      <JoinGuest class="mt-4" :disabled="!read" :invite="invite" :to="$route.query.to || '/'" />
    </template>
  </FormPage>
</template>

<script>
import { mapGetters, mapState } from 'vuex'
import { REFUSED } from '~/utils/guests'

export default {
  middleware: ({ error, store: { state } }) =>
    state.reader.guests ||
    error({ statusCode: state.reader.guests === null ? 503 : 404, message: '' }),
  data() {
    return { invite: '', read: !!this.$route.query.own }
  },
  head: () => ({ title: 'Join', meta: [{ name: 'robots', content: 'noindex' }] }),
  computed: {
    ...mapState(['reader']),
    ...mapGetters('reader', ['first']),
    here: ({ invite, reader: { space } }) => !!invite && !!space && space.invite === invite,
    refused: ({ $route }) =>
      $route.query.refused && (REFUSED[$route.query.refused] || REFUSED.other),
  },
  // Another invite can be opened on this page, and Nuxt then keeps the page.
  watch: { '$route.hash': 'readInvite' },
  created() {
    // As HTML, since a browser with scripts has only its text to compare.
    this.unread =
      '<p class="mt-3">This page can’t read an invite without JavaScript. If you have no invite, you can <a href="/join?own=1">join with a space of your own</a>.</p>'
  },
  mounted() {
    this.readInvite()
  },
  methods: {
    readInvite() {
      this.invite = window.location.hash.slice(1)
      this.read = true
    },
  },
}
</script>
