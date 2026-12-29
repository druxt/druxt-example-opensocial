<!-- A member's name, which leads to their page. A visitor can't open one. Point
     at the name for the card about them, which MemberCard.vue draws. -->
<template>
  <NuxtLink
    v-if="person.to && $store.state.reader.uuid"
    class="os-name"
    :to="person.to"
    :data-member="person.uuid"
    >{{ person.name }}</NuxtLink
  >
  <span v-else class="os-name">{{ person.name }}</span>
</template>

<script>
export default {
  props: { person: { type: Object, required: true } },
}
</script>
