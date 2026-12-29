<!-- Links that narrow a list, over the list as it moves. The choice is in the
     address, so it can be shared, and Back undoes it. Nothing is asked again. -->
<template>
  <StickyBar>
    <nav class="tabs os-bar" :aria-label="label">
      <ul>
        <li v-for="{ text, value } in all" :key="value" :class="{ 'is-active': value === chosen }">
          <NuxtLink
            :to="{ query: value ? { [name]: value } : {} }"
            :aria-current="value === chosen ? 'true' : null"
            >{{ text }}</NuxtLink
          >
        </li>
      </ul>
    </nav>
  </StickyBar>
</template>

<script>
export default {
  props: {
    // What it is called in the address, and for a screen reader.
    name: { type: String, required: true },
    label: { type: String, required: true },
    // The first one, for all there is.
    every: { type: String, required: true },
    options: { type: Array, required: true },
  },
  computed: {
    all: ({ every, options }) => [{ text: every, value: '' }, ...options],
    chosen: ({ $route, name }) => $route.query[name] || '',
  },
}
</script>
