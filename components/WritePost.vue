<!-- Writes a post, in the home stream or in a group. The words stay in the box
     until Drupal has them. -->
<template>
  <EntityForm :resource="resource" :check="ready" action="Post" @refused="refused" @saved="saved">
    <div class="os-write is-post">
      <Face v-bind="reader.person" :size="44" />
      <div>
        <FormField v-slot="box" name="post" :label="label" :problem="problem">
          <textarea v-bind="box" v-model="text" class="textarea" rows="2" @input="problem = ''" />
        </FormField>
        <p class="help">Only people with your invite link see this.</p>
      </div>
    </div>
    <template #buttons><slot /></template>
  </EntityForm>
</template>

<script>
import { mapState } from 'vuex'
import { postOf, problemsFrom } from '~/utils/writing'

export default {
  provide: { within: 'write' },
  props: { group: { type: Object, default: null } },
  data: () => ({ problem: '', sent: '', text: '' }),
  computed: {
    ...mapState(['reader']),
    label: ({ group }) => (group ? 'Write a post in this group' : 'Write a post'),
    resource: ({ group, text }) => postOf(text, group),
  },
  methods: {
    ready() {
      this.problem = this.text.trim() ? '' : 'Write some text.'
      this.sent = this.text
      return !this.problem
    },
    refused(answer) {
      this.problem = problemsFrom(answer).post || ''
    },
    async saved() {
      // More may be in the box by now, and that is not in Drupal.
      if (this.text === this.sent) this.text = ''
      this.$store.commit('stay/set', { message: { text: 'Posted' } })
      // Nuxt gives back a refresh that is running, which may be from before this.
      await this.shown
      this.shown = this.$nuxt.refresh()
    },
  },
}
</script>
