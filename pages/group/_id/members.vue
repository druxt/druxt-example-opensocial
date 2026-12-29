<!-- Open Social shows the members of a group to its members alone. -->
<template>
  <div v-if="members.length" class="columns is-multiline">
    <div v-for="member in members" :key="member.uuid" class="column is-6">
      <div class="card card-content">
        <div class="os-row"><Face v-bind="member" :size="64" /><PersonName :person="member" /></div>
      </div>
    </div>
  </div>
  <p v-else class="card card-content">Drupal shows the members of a group to its members.</p>
</template>

<script>
export default {
  inheritAttrs: false,
  props: { members: { type: Array, required: true } },
}
</script>
