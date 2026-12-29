<!-- Opens the search, which FindAnything.vue draws. A phone has the picture alone. -->
<template>
  <button
    type="button"
    class="button os-find-open"
    aria-label="Find anything"
    aria-haspopup="dialog"
    @click="$store.commit('stay/set', { finding: true })"
  >
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M8 13A5 5 0 1 0 8 3a5 5 0 0 0 0 10M11.8 11.8L15 15" />
    </svg>
    <span class="is-hidden-touch">Find anything</span>
  </button>
</template>
