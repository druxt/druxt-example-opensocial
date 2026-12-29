<!-- Starts a topic from the stream. The form opens in the corner: DraftTopic.vue. -->
<template>
  <section class="card card-content">
    <WriteTopic class="os-row os-start">
      <Face v-bind="reader.person" :size="44" />
      <span class="input">Start a topic</span>
    </WriteTopic>
  </section>
</template>

<script>
import { mapState } from 'vuex'

export default { computed: mapState(['reader']) }
</script>
