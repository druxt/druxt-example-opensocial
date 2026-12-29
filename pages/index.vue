<!-- The home stream. Every reader's page makes the same requests, and what
     Drupal answers to each is what they see. Nothing here chooses by person. -->
<template>
  <div>
    <VisitorHero v-if="!reader.uuid" class="os-wide" />
    <h1 class="is-sr-only">{{ reader.uuid ? 'Home' : 'Latest from the community' }}</h1>
    <div class="columns is-variable is-5 is-desktop">
      <aside v-if="reader.uuid" class="column is-3-desktop is-hidden-touch" aria-label="You">
        <div class="os-stack os-side">
          <ReaderCard />
          <GroupList />
        </div>
      </aside>
      <div class="column">
        <FilterBar name="show" label="What to show" every="Everything" :options="tabs" />
        <div class="os-stack">
          <ReaderNote :content="content" :posts="posts" />
          <GuestSpace v-if="reader.space" />
          <Composer v-if="writes" />
          <JoinToWrite v-else-if="joins" />
          <Stream :items="stream" />
          <p v-if="!stream.length" class="card card-content">Nothing here yet.</p>
        </div>
      </div>
      <aside
        class="column"
        :class="reader.uuid ? 'is-3-desktop' : 'is-4-desktop'"
        aria-label="Around the community"
      >
        <div class="os-side os-stack">
          <ComingUp />
          <DruxtExampleNote
            title="A page changes, and the rest stays."
            body="Press “Keep open” under a topic, and go to other pages. Its window is in the layout, beside the page, so it stays with what you typed."
            file="layouts/default.vue"
          />
        </div>
      </aside>
    </div>
  </div>
</template>

<script>
import { mapGetters, mapState } from 'vuex'
import { groupIds } from '~/utils/social'

export default {
  data: () => ({ content: [], groups: [], posts: [] }),
  async fetch() {
    const [topics, events, words, photos, memberships] = await Promise.all([
      this.$list('node--topic'),
      this.$list('node--event'),
      this.$list('post--post'),
      this.$list('post--photo'),
      this.reader.uuid ? this.$list('group_content--flexible_group-group_membership') : [],
    ])
    this.content = [...topics, ...events]
    this.posts = [...words, ...photos]
    this.groups = memberships
      .filter(({ relationships }) => relationships.entity_id.data.id === this.reader.uuid)
      .flatMap(groupIds)
  },
  head: () => ({ title: 'Home' }),
  computed: {
    ...mapState(['reader']),
    ...mapGetters('reader', ['joins', 'writes']),
    stream: ({ $route, content, groups, posts }) => {
      const { show } = $route.query
      return [...content, ...posts]
        .filter((item) => show !== 'events' || item.type === 'node--event')
        .filter((item) => show !== 'groups' || groupIds(item).some((id) => groups.includes(id)))
        .sort((a, b) => (a.attributes.created < b.attributes.created ? 1 : -1))
    },
    tabs: ({ reader }) => [
      ...(reader.uuid ? [{ text: 'Your groups', value: 'groups' }] : []),
      { text: 'Events', value: 'events' },
    ],
  },
}
</script>
