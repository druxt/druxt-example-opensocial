<!-- Who the site is read as, at the side of every list. -->
<template>
  <section class="card">
    <div class="card-content has-text-centered">
      <Face v-bind="reader.person" :size="96" />
      <h2 class="title is-4 mt-3 mb-2">{{ reader.person.name }}</h2>
      <p class="os-meta">{{ reader.intro }}</p>
      <p class="os-meta mt-3"><a href="/?reader=visitor">Log out</a></p>
    </div>
  </section>
</template>

<script>
import { mapState } from 'vuex'

export default { computed: mapState(['reader']) }
</script>
