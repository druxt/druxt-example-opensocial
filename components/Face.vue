<!-- A member's face, or a group's picture, or the first letter of a name with
     none. The name is always beside it, so it says nothing itself. -->
<template>
  <img
    v-if="face"
    class="os-face"
    :class="{ 'is-square': square }"
    :src="face"
    alt=""
    :width="size"
    :height="size"
    :style="{ width: `${size}px`, height: `${size}px` }"
  />
  <span
    v-else
    class="os-face"
    :class="{ 'is-square': square }"
    aria-hidden="true"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.4}px` }"
    >{{ name.slice(0, 1).toUpperCase() }}</span
  >
</template>

<script>
export default {
  // A member or a group comes whole, and only these are of use here.
  inheritAttrs: false,
  props: {
    face: { type: String, default: '' },
    name: { type: String, default: '' },
    size: { type: Number, default: 48 },
    square: { type: Boolean, default: false },
  },
}
</script>
