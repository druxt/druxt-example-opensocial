<!-- What a reader who is not a guest has in the place of a form. -->
<template>
  <section class="card card-content">
    <p class="mb-3">
      The members of this demo only read. A guest can write, in a space of their own.
    </p>
    <JoinGuest :to="to" />
  </section>
</template>

<script>
export default {
  // Where to go then, when it is not the page they are on.
  props: { to: { type: String, default: '' } },
}
</script>
