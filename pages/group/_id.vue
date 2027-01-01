<!-- What stays while a group's tabs change: its top, the tabs and its members.
     Each tab is a page of its own, in the folder beside this file. Drupal's
     router leaves groups out, so this has their addresses. -->
<template>
  <div class="os-stack">
    <DruxtEntity :type="group.type" :value="group" />
    <StickyBar v-slot="{ stuck }">
      <nav class="tabs os-bar" aria-label="In this group">
        <span v-if="stuck" class="os-row os-slim is-hidden-mobile" aria-hidden="true">
          <Face :face="picture" :name="group.attributes.label" square :size="32" />
          <span class="os-name">{{ group.attributes.label }}</span>
        </span>
        <ul>
          <li
            v-for="{ count, name, to } in tabs"
            :key="to"
            :class="{ 'is-active': to === $route.path }"
          >
            <NuxtLink :to="to" :aria-current="to === $route.path ? 'page' : null">
              {{ name }}<span v-if="count" class="tag is-rounded ml-2">{{ count }}</span>
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </StickyBar>
    <div class="columns is-variable is-5">
      <div class="column is-8">
        <NuxtChild v-bind="{ events, group, members, posts, topics }" />
      </div>
      <aside class="column">
        <div class="os-stack os-side">
          <section v-if="members.length" class="card">
            <div class="card-content">
              <h2 class="os-h">Members</h2>
              <div class="os-list">
                <div v-for="member in members" :key="member.uuid" class="os-row">
                  <Face v-bind="member" :size="44" /><PersonName :person="member" />
                </div>
              </div>
            </div>
          </section>
          <DruxtExampleNote
            title="Each tab is a page inside this page."
            body="Nuxt changes what is under the tabs, and keeps the rest where it is. Move down, and the tabs follow."
            match="/jsonapi/node/topic"
            file="pages/group/_id.vue"
          />
        </div>
      </aside>
    </div>
  </div>
</template>

<script>
import { groupIds, person, pictureOf, related } from '~/utils/social'

export default {
  // For the wrapper that draws the top, components/druxt/entity/group/FlexibleGroup.vue.
  provide() {
    return { belongs: () => this.belongs }
  },
  middleware: 'member',

  // Open Social lets nobody filter by group over JSON:API, so this asks for all
  // a reader may read, and keeps what is in this one.
  async asyncData({ app: { $list }, error, params }) {
    const groups = await $list('group--flexible_group')
    const group = groups.find((one) => `${one.attributes.drupal_internal__id}` === params.id)
    if (!group) return error({ statusCode: 404, message: '' })
    const here = async (type) =>
      (await $list(type)).filter((item) => groupIds(item).includes(group.id))
    const [topics, events, words, photos, memberships] = await Promise.all([
      here('node--topic'),
      here('node--event'),
      here('post--post'),
      here('post--photo'),
      here('group_content--flexible_group-group_membership'),
    ])
    const members = memberships.map((one) => person(related(one, 'entity_id'), one.included))
    return { events, group, members, posts: [...words, ...photos], topics }
  },

  head() {
    return { title: this.group.attributes.label }
  },
  computed: {
    belongs: ({ $store, members }) => members.some(({ uuid }) => uuid === $store.state.reader.uuid),
    picture: ({ group }) => pictureOf(related(group, 'field_group_image')),
    tabs: ({ $route, events, members, topics }) => {
      const to = `/group/${$route.params.id}`
      return [
        { name: 'Stream', to },
        { name: 'Topics', to: `${to}/topics`, count: topics.length },
        { name: 'Events', to: `${to}/events`, count: events.length },
        { name: 'Members', to: `${to}/members`, count: members.length },
      ]
    },
  },
}
</script>
