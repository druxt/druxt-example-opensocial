<!-- A text field. Drupal cleans what a member wrote and sends it as
     `processed`. Without that, only its words are shown: what a member typed is
     never drawn as HTML on Drupal's behalf. -->
<template>
  <!-- eslint-disable-next-line vue/no-v-html -->
  <div
    v-if="(field || {}).processed"
    class="os-body"
    @click="$followLink"
    v-html="field.processed"
  />
  <div v-else class="os-body">
    <p v-for="(line, index) in lines" :key="index">{{ line }}</p>
  </div>
</template>

<script>
import { words } from '~/utils/social'

export default {
  props: { field: { type: Object, default: null } },
  computed: { lines: ({ field }) => words(field).split('\n').filter(Boolean) },
}
</script>
