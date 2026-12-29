<!-- For a visitor, where Drupal returned nothing. -->
<template>
  <div class="card">
    <div class="card-content">
      <p class="mb-4">Drupal shows {{ what }} to members only.</p>
      <NuxtLink class="button is-primary" to="/user/login">Log in</NuxtLink>
    </div>
  </div>
</template>

<script>
export default { props: { what: { type: String, required: true } } }
</script>
