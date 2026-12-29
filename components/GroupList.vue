<!-- The groups the reader is in. -->
<template>
  <section class="card">
    <div class="card-content">
      <h2 class="os-h">{{ groups.length === 1 ? 'Your group' : 'Your groups' }}</h2>
      <p v-if="!groups.length" class="os-meta">None yet.</p>
      <div v-else class="os-list">
        <NuxtLink v-for="group in groups" :key="group.to" class="os-row" :to="group.to">
          <Face v-bind="group" square :size="48" />
          <span>
            <span class="os-name">{{ group.name }}</span><br /><span class="os-meta"
              >{{ group.members }} members</span
            >
          </span>
        </NuxtLink>
      </div>
    </div>
  </section>
</template>

<script>
import { groupAs, groupIds } from '~/utils/social'

export default {
  data: () => ({ groups: [] }),
  async fetch() {
    const [groups, members] = await Promise.all([
      this.$list('group--flexible_group'),
      this.$list('group_content--flexible_group-group_membership'),
    ])
    const { uuid } = this.$store.state.reader
    this.groups = groups
      .map((group) => ({
        group,
        members: members.filter((one) => groupIds(one).includes(group.id)),
      }))
      .filter(({ members }) => members.some((one) => one.relationships.entity_id.data.id === uuid))
      .map(({ group, members }) => ({ ...groupAs(group), members: members.length }))
  },
}
</script>
