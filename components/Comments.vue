<!-- The comments on a topic or an event, each reply under what it answers, and
     a form for a member's own. A comment shows at once, while it is on its way
     to Drupal. If Drupal refuses it, its words go back in the box. -->
<template>
  <section :id="inline ? null : 'comments'" :class="{ card: !inline }">
    <div :class="inline ? 'os-said' : 'card-content os-page'">
      <h2 v-if="!inline" class="title is-4">{{ heading }}</h2>
      <div class="os-stack">
        <DruxtEntity
          v-for="comment in comments"
          :key="comment.id"
          :type="comment.type"
          :value="comment"
          :class="{ 'os-reply': depthOf(comment) }"
          @input="$store.commit('comments/changed')"
        />
        <div v-for="{ text } in sending" :key="text" class="os-comment is-sending">
          <Face v-bind="reader.person" :size="44" />
          <div>
            <span class="os-name">{{ reader.person.name }}</span>
            <span class="os-meta">Sending</span>
            <p class="os-body">{{ text }}</p>
          </div>
        </div>
        <form v-if="reader.uuid" class="os-write" @submit.prevent="send">
          <Face v-if="!inline" v-bind="reader.person" :size="44" />
          <label>
            <span class="label" :class="{ 'is-sr-only': inline }">Your comment</span>
            <textarea
              v-model="draft"
              class="textarea"
              :rows="inline ? 1 : 2"
              :placeholder="inline ? 'Write a comment' : null"
              @keydown.enter.exact="enter"
            />
          </label>
          <button type="submit" class="button is-primary">Send</button>
        </form>
        <p v-else><NuxtLink to="/user/login">Log in</NuxtLink> to comment.</p>
      </div>
    </div>
  </section>
</template>

<script>
import { mapState } from 'vuex'
import { settled } from '~/plugins/smooth.client'
import { commentsOf } from '~/utils/queries'
import { inThreads } from '~/utils/social'

export default {
  props: {
    entity: { type: Object, required: true },
    // Drupal's field that the comments belong to.
    field: { type: String, required: true },
    // In a stream's card or a small window, and not a card of its own.
    inline: { type: Boolean, default: false },
  },
  data: () => ({ comments: [] }),
  fetch() {
    return this.load()
  },
  computed: {
    ...mapState(['reader']),
    // The words are in the store, so they are there on the next page too.
    draft: {
      get() {
        return this.$store.state.comments.drafts[this.entity.id] || ''
      },
      set(text) {
        this.$store.commit('comments/write', { id: this.entity.id, text })
      },
    },
    sending: ({ $store, entity }) =>
      $store.state.comments.sending.filter(({ id }) => id === entity.id),
    heading: ({ comments: { length } }) =>
      length ? `${length} ${length === 1 ? 'comment' : 'comments'}` : 'Comments',
  },
  watch: {
    // One was sent, changed or deleted, here or in another place on the page.
    '$store.state.comments.changes': 'load',
  },
  methods: {
    /** How deep a comment is. Drupal's `thread` has a part for each one above it. */
    depthOf: ({ attributes }) => (attributes.thread || '').split('.').length - 1,
    async load() {
      this.comments = inThreads(await this.$list('comment--comment', commentsOf(this.entity)))
      this.$emit('count', this.comments.length)
    },
    async send() {
      const { entity, field } = this
      const text = this.draft.trim()
      if (!text) return
      const sent = this.$store.dispatch('comments/send', { entity, field, text })
      await this.showLast()
      await sent
      await this.showLast()
    },
    /** Brings the newest into view, in a window that is longer than it shows. */
    async showLast() {
      await settled()
      const last = [...this.$el.querySelectorAll('.os-comment')].pop()
      if (last) last.scrollIntoView({ block: 'nearest' })
    },
    /** A box of one line sends with Enter, but not while a word is being composed. */
    enter(event) {
      if (!this.inline || event.isComposing) return
      event.preventDefault()
      this.send()
    },
  },
}
</script>
