<!-- Open Social's page of all topics. The view has ten to a page, so this asks
     for the topics themselves, and the bar over them picks a kind. -->
<template>
  <Listing v-slot="{ items }" type="node--topic">
    <PageHead title="Topics" :count="items.length">
      <WriteTopic v-if="$store.getters['reader/writes']" class="button" />
      <JoinGuest v-else-if="$store.getters['reader/joins']" to="/node/add/topic"
        >Join as a guest to write</JoinGuest
      >
    </PageHead>
    <FilterBar name="kind" label="Kinds of topic" every="All" :options="kindsIn(items)" />
    <ListNote
      class="mb-5"
      match="/jsonapi/node/topic"
      file="components/druxt/view/LatestTopicsPageLatestTopics.vue"
    />
    <TopicGrid :topics="items.filter(isShown)" wide />
  </Listing>
</template>

<script>
import { DruxtViewsViewMixin } from 'druxt-views'
import { firstOf } from '~/utils/social'

const kindOf = (topic) => (firstOf(topic, 'field_topic_type') || {}).attributes || {}

export default {
  mixins: [DruxtViewsViewMixin],
  head: () => ({ title: 'Topics' }),
  methods: {
    isShown(topic) {
      const { kind } = this.$route.query
      return !kind || kindOf(topic).name === kind
    },
    kindsIn: (topics) =>
      [...new Set(topics.map((topic) => kindOf(topic).name))]
        .filter(Boolean)
        .sort()
        .map((name) => ({ text: name, value: name })),
  },
}
</script>
