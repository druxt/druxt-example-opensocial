<!-- The top of a list: what it is, how many Drupal returned, and what a member can add. -->
<template>
  <div
    class="is-flex is-flex-wrap-wrap is-align-items-center is-justify-content-space-between mb-5"
  >
    <h1 class="title is-2 mb-0">
      {{ title }} <span class="tag is-rounded is-medium">{{ count }}</span>
    </h1>
    <slot />
  </div>
</template>

<script>
export default {
  props: {
    title: { type: String, required: true },
    count: { type: Number, default: 0 },
  },
}
</script>
