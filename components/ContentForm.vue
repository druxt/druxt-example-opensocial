<!-- The form for a topic or an event, new or a member's own. -->
<template>
  <!-- An element of its own: Nuxt keeps what a component fetched on its element. -->
  <div>
    <EntityForm
      :resource="resource"
      :check="ready"
      :action="action"
      @refused="$emit('refused')"
      @saved="$emit('saved', $event)"
    >
      <FormField v-slot="box" label="Title" name="title" :problem="problems.title">
        <input
          v-bind="box"
          v-model="form.title"
          v-focus
          class="input"
          type="text"
          maxlength="255"
        />
      </FormField>
      <FormField v-if="!isEvent" v-slot="box" label="Kind" name="kind" :problem="problems.kind">
        <div class="select">
          <select v-bind="box" v-model="form.kind">
            <option value="" disabled>Choose one</option>
            <option v-for="{ id, name } in kinds" :key="id" :value="id">{{ name }}</option>
          </select>
        </div>
      </FormField>
      <template v-if="isEvent">
        <div class="columns mb-0">
          <div class="column">
            <FormField v-slot="box" label="Starts" name="start" :problem="problems.start">
              <input v-bind="box" v-model="form.start" class="input" type="datetime-local" />
            </FormField>
          </div>
          <div class="column">
            <FormField v-slot="box" label="Ends" name="end" :problem="problems.end">
              <input v-bind="box" v-model="form.end" class="input" type="datetime-local" />
            </FormField>
          </div>
        </div>
        <FormField v-slot="box" label="Place" name="place">
          <input v-bind="box" v-model="form.place" class="input" type="text" maxlength="255" />
        </FormField>
      </template>
      <FormField v-slot="box" label="Text" name="body" :problem="problems.body">
        <textarea v-bind="box" v-model="form.body" class="textarea" :rows="short ? 3 : 8" />
      </FormField>
      <FormField v-slot="box" label="Who can read it" name="visibility">
        <div class="select">
          <select v-bind="box" v-model="form.visibility">
            <option value="public">Public</option>
            <option value="community">Community</option>
            <!-- Only a group closes a thing, and nothing here puts one in a group. -->
            <option v-if="closed" value="group">Group members</option>
          </select>
        </div>
      </FormField>
      <template #buttons><slot /></template>
    </EntityForm>
  </div>
</template>

<script>
import { formOf, problemsIn, resourceOf } from '~/utils/writing'

export default {
  provide() {
    return { within: this.short ? 'draft' : 'field' }
  },
  props: {
    type: { type: String, required: true },
    // What is there already, for a change of it.
    entity: { type: Object, default: null },
    // In the corner, and not a page of its own.
    short: { type: Boolean, default: false },
  },
  data: ({ entity, type }) => ({
    form: formOf(type, entity || {}),
    kinds: [],
    problems: {},
  }),
  async fetch() {
    if (this.isEvent) return
    const { data } = await this.$store.dispatch('druxt/getCollection', {
      type: 'taxonomy_term--topic_types',
      query: 'fields[taxonomy_term--topic_types]=name',
    })
    this.kinds = data.map(({ attributes, id }) => ({ id, name: attributes.name }))
  },
  computed: {
    action: ({ entity, short }) => (entity ? 'Save' : short ? 'Create topic' : 'Publish'),
    closed: ({ entity }) => !!entity && entity.attributes.field_content_visibility === 'group',
    isEvent: ({ type }) => type === 'node--event',
    resource: ({ entity, form, type }) => resourceOf(type, form, entity),
  },
  watch: {
    'form.title'(title) {
      this.$emit('titled', title)
    },
  },
  methods: {
    /** Whether the form can be sent. If not, it says why, and goes to the first box to mend. */
    ready() {
      this.problems = problemsIn(this.type, this.form)
      const [first] = Object.keys(this.problems)
      if (first) this.$el.querySelector(`[name=${first}]`).focus()
      return !first
    },
  },
}
</script>
