<!-- A picture that one of an entity's fields has, with Drupal's words for it. -->
<template>
  <img v-if="src" class="os-pic" :src="src" :alt="alt" :style="{ aspectRatio: ratio }" />
</template>

<script>
import { firstOf, pictureOf } from '~/utils/social'

export default {
  props: {
    of: { type: Object, required: true },
    field: { type: String, required: true },
    ratio: { type: String, default: '16 / 7' },
  },
  computed: {
    src: ({ field, of }) => pictureOf(firstOf(of, field)),
    alt: ({ field, of }) => {
      const { data } = of.relationships[field] || {}
      return (([].concat(data || [])[0] || {}).meta || {}).alt || ''
    },
  },
}
</script>
