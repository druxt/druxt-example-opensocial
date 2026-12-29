<!-- Open Social's page of all groups. A visitor is given none. The view's rows
     come with no pictures, so this asks for the groups themselves. -->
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
import { DruxtViewsViewMixin } from 'druxt-views'

export default {
  mixins: [DruxtViewsViewMixin],
  head: () => ({ title: 'Groups' }),
}
</script>
