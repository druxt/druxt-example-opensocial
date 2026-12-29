<!-- What a guest needs to know: who they are, who reads what they write, how to
     bring somebody else in, and how to leave. -->
<template>
  <section class="card card-content os-list" aria-label="Your space">
    <div class="os-row">
      <Face v-bind="reader.person" :size="64" />
      <div>
        <h2 class="title is-5 mb-1">You are {{ reader.person.name }}</h2>
        <p class="os-meta">{{ company }}</p>
      </div>
    </div>
    <p>Only people with your invite link see what you write. It all goes at the daily reset.</p>
    <div class="field has-addons">
      <div class="control is-expanded">
        <input
          ref="link"
          class="input"
          type="text"
          readonly
          aria-label="Your invite link"
          :value="link"
          @focus="$event.target.select()"
        />
      </div>
      <div class="control">
        <button type="button" class="button is-primary" @click="copy">
          {{ copied ? 'Copied' : 'Copy link' }}
        </button>
      </div>
    </div>
    <p class="os-meta"><a href="/?reader=visitor">Leave</a>. You can’t come back as this guest.</p>
  </section>
</template>

<script>
import { mapState } from 'vuex'
import { inviteLink } from '~/utils/guests'

export default {
  data: () => ({ copied: false, origin: '' }),
  computed: {
    ...mapState(['reader']),
    company: ({ reader: { space } }) => {
      const others = space.people.length - 1
      if (!others) return 'You are the only guest in your space.'
      return others === 1
        ? 'One other guest is in your space.'
        : `${others} other guests are in your space.`
    },
    link: ({ origin, reader }) => inviteLink(reader.space.invite, origin),
  },
  mounted() {
    this.origin = window.location.origin
  },
  methods: {
    async copy() {
      // A browser that won't copy leaves the link selected, for the keyboard.
      this.$refs.link.select()
      await navigator.clipboard.writeText(this.link)
      this.copied = true
      setTimeout(() => (this.copied = false), 3000)
    },
  },
}
</script>
