<!-- A page with one form: a title, and a column no wider than its boxes need. -->
<template>
  <div class="columns is-centered">
    <div class="column is-7-desktop">
      <div class="card card-content os-page">
        <h1 class="title is-3">{{ title }}</h1>
        <slot />
      </div>
    </div>
  </div>
</template>

<script>
export default {
  props: { title: { type: String, required: true } },
}
</script>
