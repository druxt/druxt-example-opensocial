<!-- Topics, as cards. Each is a DruxtEntity, so its wrapper draws it. -->
<template>
  <div class="columns is-multiline is-variable is-5">
    <div
      v-for="topic in topics"
      :key="topic.id"
      class="column is-6"
      :class="{ 'is-4-desktop': wide }"
    >
      <DruxtEntity class="is-tall" :type="topic.type" :value="topic" mode="teaser" />
    </div>
  </div>
</template>

<script>
export default {
  props: {
    topics: { type: Array, required: true },
    wide: { type: Boolean, default: false },
  },
}
</script>
