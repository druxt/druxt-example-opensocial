<!-- The topic or event a reader keeps open. It is in the layout, so it stays while
     the pages change. Druxt gets the entity, and the slot says how to draw it here. -->
<template>
  <StayWindow
    v-if="kept"
    :key="kept.id"
    :title="kept.title"
    :value="keptOpen"
    @input="set({ keptOpen: $event })"
    @close="set({ kept: null, keptOpen: false })"
  >
    <DruxtEntity :type="kept.type" :uuid="kept.id">
      <template #default="{ entity }">
        <div v-if="entity && entity.attributes" class="os-list">
          <EventDates v-if="kept.type === 'node--event'" :event="entity" />
          <RichText :field="entity.attributes.body" />
          <p v-if="!here"><NuxtLink :to="kept.to">Open as a page</NuxtLink></p>
          <Comments
            :entity="entity"
            :field="kept.type === 'node--event' ? 'field_event_comments' : 'field_topic_comments'"
            inline
          />
        </div>
      </template>
    </DruxtEntity>
  </StayWindow>
</template>

<script>
import { mapMutations, mapState } from 'vuex'

export default {
  computed: {
    ...mapState('stay', ['kept', 'keptOpen']),
    /** Whether its own page is the one behind it. */
    here: ({ $route, kept }) => !!kept && kept.to === $route.path,
  },
  watch: { here: 'settle', kept: 'settle' },
  methods: {
    ...mapMutations('stay', ['set']),
    /** On its own page it folds, and it opens again on the next. */
    settle() {
      if (this.here && this.keptOpen) {
        this.again = true
        this.set({ keptOpen: false })
      } else if (!this.here) {
        if (this.kept && this.again) this.set({ keptOpen: true })
        this.again = false
      }
    },
  },
}
</script>
