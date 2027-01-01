<!-- A form of the site's own over DruxtEntityForm, which sends the resource and
     gives Drupal's answer to every component that shows it. -->
<template>
  <DruxtEntityForm
    ref="druxt"
    :type="resource.type"
    :value="resource"
    @error="refused"
    @submit="saved"
  >
    <template #default>
      <form novalidate @submit.prevent="send">
        <slot />
        <p v-if="error" class="notification is-danger is-light" role="alert">{{ error }}</p>
        <div class="buttons mt-3" :class="{ 'are-small': small }">
          <button type="submit" class="button is-primary" :class="{ 'is-loading': busy }">
            {{ action }}
          </button>
          <slot name="buttons" />
        </div>
      </form>
    </template>
  </DruxtEntityForm>
</template>

<script>
import { problemsFrom, reasonOf } from '~/utils/writing'

export default {
  props: {
    // What to send, as JSON:API has it. One with an ID changes what is there.
    resource: { type: Object, required: true },
    // What the button says.
    action: { type: String, required: true },
    // Says whether it is ready to be sent.
    check: { type: Function, default: () => true },
    small: { type: Boolean, default: false },
  },
  data: () => ({ busy: false, error: '' }),
  methods: {
    refused(answer) {
      // One that is about a box is said there.
      this.error = Object.keys(problemsFrom(answer)).length ? '' : reasonOf(answer)
      this.$emit('refused', answer)
    },
    saved(resource) {
      // Druxt keeps the lists it has fetched, and this may belong in one.
      this.$store.commit('druxt/flushCollection', {})
      this.$emit('saved', resource)
      // Druxt's form is now one for what it saved, and would change that next. A
      // form for something new, with more typed in it since, makes another.
      if (!this.resource.id) this.$refs.druxt.model = this.resource
    },
    async send() {
      if (this.busy || !this.check()) return
      this.busy = true
      this.error = ''
      const sent = this.$refs.druxt.onSubmit()
      this.$emit('sending')
      await sent
      this.busy = false
    },
  },
}
</script>
