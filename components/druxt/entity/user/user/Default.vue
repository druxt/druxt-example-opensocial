<!-- A member in short, for the card over their name. Drupal has two display modes
     for a member: this is `default`, and Full.vue is the whole page. -->
<template>
  <span class="os-row">
    <Face v-bind="member" :size="64" />
    <span>
      <span class="os-name">{{ member.name }}</span
      ><br /><span class="os-meta">{{ intro }}</span>
    </span>
  </span>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import { firstOf, introOf, person, shorten } from '~/utils/social'

export default {
  mixins: [DruxtEntityMixin],
  druxt: { query: { include: ['profile_profiles.field_profile_image'] } },
  computed: {
    member: ({ entity }) => person(entity, entity.included),
    intro: ({ entity }) => shorten(introOf(firstOf(entity, 'profile_profiles')), 120),
  },
}
</script>
