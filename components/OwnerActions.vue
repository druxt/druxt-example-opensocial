<!-- What a member can do with their own topic or event. -->
<template>
  <div>
    <div v-if="!asking" class="buttons">
      <NuxtLink class="button" :to="`/node/${entity.attributes.drupal_internal__nid}/edit`"
        >Edit</NuxtLink
      >
      <button type="button" class="button" @click="asking = true">Delete</button>
    </div>
    <div v-else class="notification is-warning is-light" role="alert">
      <p class="mb-3">Delete this {{ kind }}? Drupal can’t bring it back.</p>
      <div class="buttons">
        <button
          v-focus
          type="button"
          class="button is-danger"
          :class="{ 'is-loading': busy }"
          @click="remove"
        >
          Delete the {{ kind }}
        </button>
        <button type="button" class="button" @click="asking = false">Keep it</button>
      </div>
    </div>
    <p v-if="error" class="help is-danger" role="alert">{{ error }}</p>
  </div>
</template>

<script>
import { reasonOf } from '~/utils/writing'

export default {
  props: {
    entity: { type: Object, required: true },
    kind: { type: String, required: true },
  },
  data: () => ({ asking: false, busy: false, error: '' }),
  methods: {
    async remove() {
      this.busy = true
      this.error = ''
      try {
        await this.$remove(this.entity)
        // A whole new page, so that nothing Druxt kept of this one is left.
        window.location.assign(this.kind === 'event' ? '/community-events' : '/all-topics')
      } catch (error) {
        this.error = reasonOf((error.response || {}).data)
        this.busy = false
      }
    },
  },
}
</script>
