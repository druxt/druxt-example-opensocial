<!-- A member's profile, and what they wrote. -->
<template>
<div class="columns is-variable is-5">
<div class="column is-4"><div class="os-stack os-side">
    <article class="card">
      <div class="card-content has-text-centered">
        <Face v-bind="member" :size="128" />
        <h1 class="title is-3 mt-4 mb-2">{{ member.name }}</h1>
        <p v-for="line in intro" :key="line">{{ line }}</p>
        <p v-if="phone" class="os-meta mt-3">{{ phone }}</p>
      </div>
    </article>
    <DruxtExampleNote
      title="One member, drawn in two ways."
      body="Point at a name in a stream, and Druxt draws the same member as a small card: another display mode, in a file of its own."
      match="/jsonapi/user/user"
      file="components/druxt/entity/user/user/Default.vue"
    />
</div></div>
<div class="column"><div class="os-stack">
    <section>
      <h2 class="title is-4">Topics</h2>
      <TopicGrid v-if="topics.length" :topics="topics" />
      <p v-else class="card card-content">No topics yet.</p>
    </section>
    <section>
      <h2 class="title is-4">Events</h2>
      <div v-if="events.length" class="os-stack">
        <DruxtEntity
          v-for="event in events"
          :key="event.id"
          :type="event.type"
          :value="event"
          mode="teaser"
        />
      </div>
      <p v-else class="card card-content">No events yet.</p>
    </section>
</div></div>
  </div>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import { firstOf, introOf, isOwn, person } from '~/utils/social'

export default {
  mixins: [DruxtEntityMixin],
  druxt: { query: { include: ['profile_profiles.field_profile_image'] } },
  data: () => ({ events: [], topics: [] }),
  async fetch() {
    const [topics, events] = await Promise.all([
      this.$list('node--topic'),
      this.$list('node--event'),
    ])
    this.topics = topics.filter((topic) => isOwn(topic, this.entity.id))
    this.events = events.filter((event) => isOwn(event, this.entity.id))
  },
  head() {
    return { title: this.member.name }
  },
  computed: {
    member: ({ entity }) => person(entity, entity.included),
    profile: ({ entity }) => firstOf(entity, 'profile_profiles') || {},
    intro: ({ profile }) => introOf(profile).split('\n').filter(Boolean),
    phone: ({ profile }) => (profile.attributes || {}).field_profile_phone_number,
  },
}
</script>
