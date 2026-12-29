<!-- Open Social's page of all groups. A visitor is given none. -->
<template>
  <Listing v-slot="{ items }" type="group--flexible_group">
    <PageHead title="Groups" :count="items.length" />
    <ListNote
      class="mb-5"
      match="/jsonapi/group/flexible_group"
      file="components/druxt/view/NewestGroupsPageAllGroups.vue"
    />
    <MembersOnly v-if="!$store.state.reader.uuid" what="the groups" />
    <div class="columns is-multiline is-variable is-5">
      <div v-for="group in items" :key="group.id" class="column is-6">
        <DruxtEntity class="is-tall" :type="group.type" :value="group" mode="teaser" />
      </div>
    </div>
  </Listing>
</template>

<script>
export default {
  // Druxt passes the view's own rows and pager. Its rows come with no pictures.
  inheritAttrs: false,
  head: () => ({ title: 'Groups' }),
}
</script>
