<!-- A box of a form with its label, and what is wrong with it. -->
<template>
  <div class="field">
    <label class="label" :for="id">{{ label }}</label>
    <div class="control">
      <!-- As one object, because a slot's own `name` says which slot it is. -->
      <slot v-bind="box" />
    </div>
    <p v-if="problem" :id="`${id}-problem`" class="help is-danger">{{ problem }}</p>
  </div>
</template>

<script>
export default {
  // Two forms can be on a page at once: the page's own, and one in the corner.
  inject: { within: { default: 'field' } },
  props: {
    label: { type: String, required: true },
    name: { type: String, required: true },
    problem: { type: String, default: '' },
  },
  computed: {
    id: ({ name, within }) => `${within}-${name}`,
    box: ({ id, name, problem }) => ({
      id,
      name,
      'aria-invalid': problem ? 'true' : null,
      'aria-describedby': problem ? `${id}-problem` : null,
    }),
  },
}
</script>
