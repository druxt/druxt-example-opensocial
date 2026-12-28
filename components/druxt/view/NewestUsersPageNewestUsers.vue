<!-- Open Social's page of all members. The view has ten to a page, so this asks
     for the profiles themselves and shows them all. -->
<template>
  <Listing v-slot="{ items }" type="profile--profile">
    <PageHead title="Members" :count="membersIn(items).length" />
    <ListNote
      class="mb-5"
      match="/jsonapi/profile/profile"
      file="components/druxt/view/NewestUsersPageNewestUsers.vue"
    />
    <MembersOnly v-if="!$store.state.reader.uuid" what="the members" />
    <div class="columns is-multiline is-variable is-5">
      <div v-for="member in membersIn(items)" :key="member.uuid" class="column is-6 is-4-desktop">
        <article class="card is-tall">
          <div class="card-content os-list">
            <div class="os-row">
              <Face v-bind="member" :size="64" />
              <h2><PersonName :person="member" /></h2>
            </div>
            <p v-if="member.intro" class="os-meta">{{ shorten(member.intro, 140) }}</p>
          </div>
        </article>
      </div>
    </div>
  </Listing>
</template>

<script>
import { membersIn, shorten } from '~/utils/social'

export default {
  // Druxt passes the view's own rows and pager, which this does not use.
  inheritAttrs: false,
  head: () => ({ title: 'Members' }),
  methods: { membersIn, shorten },
}
</script>
