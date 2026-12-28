<!-- What became of something a member did. There is one place for it, in the
     layout, so it is there on the next page too. -->
<template>
  <div
    class="os-message"
    role="status"
    @mouseenter="stay"
    @focusin="stay"
    @mouseleave="leave"
    @focusout="leave"
  >
    <div v-if="message" class="notification">
      <span>{{ message.text }}</span>
      <NuxtLink v-if="message.to" :to="message.to" @click.native="close">{{
        message.label
      }}</NuxtLink>
      <button v-else-if="message.action" type="button" @click="act">{{ message.label }}</button>
      <button type="button" class="delete" aria-label="Dismiss" @click="close" />
    </div>
  </div>
</template>

<script>
import { mapState } from 'vuex'

export default {
  computed: mapState('stay', ['message']),
  watch: {
    message: 'leave',
  },
  methods: {
    /** Nothing goes while a reader is at it. */
    stay() {
      clearTimeout(this.wait)
    },
    /** It goes by itself, but what went wrong stays until it is read. */
    leave() {
      clearTimeout(this.wait)
      if (this.message && !this.message.failed) this.wait = setTimeout(this.close, 8000)
    },
    close() {
      if (this.$el.contains(document.activeElement)) document.querySelector('main').focus()
      this.$store.commit('stay/set', { message: null })
    },
    act() {
      const { action, payload } = this.message
      this.close()
      this.$store.dispatch(action, payload)
    },
  },
}
</script>
