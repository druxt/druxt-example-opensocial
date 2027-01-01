<!-- Joins a group, and leaves it. Only a guest has it, and only on a group that
     takes anybody. What Drupal shows of the group is another after, so the page
     asks for all of it again. -->
<template>
  <button
    v-if="$store.state.reader.space && (member || open)"
    type="button"
    class="button"
    :class="{ 'is-loading': busy, 'is-primary': !member }"
    :aria-disabled="busy ? 'true' : null"
    @click="toggle"
  >
    {{ member ? 'Leave this group' : 'Join this group' }}
  </button>
</template>

<script>
import { press } from '~/utils/guests'
import { isOpen } from '~/utils/social'

export default {
  props: {
    group: { type: Object, required: true },
    member: { type: Boolean, required: true },
  },
  data: () => ({ busy: false }),
  computed: { open: ({ group }) => isOpen(group) },
  methods: {
    async toggle() {
      if (this.busy) return
      this.busy = true
      const { id, type } = this.group
      const member = !this.member
      const say = (message) => this.$store.commit('stay/set', { message })
      try {
        await press(this.$druxt.axios, 'member', { type, id, member })
        this.$store.commit('druxt/flushCollection', {})
        await this.$nuxt.refresh()
        say({ text: `You ${member ? 'joined' : 'left'} ${this.group.attributes.label}` })
      } catch ({ message }) {
        say({ text: message, failed: true })
      }
      this.busy = false
    },
  },
}
</script>
