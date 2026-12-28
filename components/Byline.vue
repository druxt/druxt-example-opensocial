<!-- Who wrote something, where, when, and who can read it. -->
<template>
  <div class="os-row">
    <Face v-bind="author" :size="48" />
    <div>
      <p>
        <PersonName :person="author" /> {{ did }}
        <template v-if="place">
          {{ place.word }}
          <NuxtLink v-if="place.to && member" class="os-name" :to="place.to">{{
            place.name
          }}</NuxtLink
          ><span v-else class="os-name">{{ place.name }}</span>
        </template>
      </p>
      <p class="os-line">
        <time class="os-meta" :datetime="entity.attributes.created">{{ date }}</time>
        <Visibility :of="entity" />
      </p>
    </div>
  </div>
</template>

<script>
import { dayOf } from '~/utils/dates'
import { authorOf, groupOf, person, related } from '~/utils/social'

export default {
  props: {
    entity: { type: Object, required: true },
    // What they did, as in "posted".
    did: { type: String, default: '' },
  },
  computed: {
    author: ({ entity }) => authorOf(entity) || { name: 'A member' },
    date: ({ entity }) => dayOf(entity.attributes.created),
    member: ({ $store }) => !!$store.state.reader.uuid,
    // A group, or the member whose page a post is on.
    place: ({ entity }) => {
      const group = groupOf(entity)
      if (group) return { ...group, word: 'in' }
      const other = person(related(entity, 'field_recipient_user'), entity.included)
      return other && { ...other, word: 'to' }
    },
  },
}
</script>
