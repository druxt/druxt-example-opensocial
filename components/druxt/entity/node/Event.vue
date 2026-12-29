<!-- The page of an event, and what opens over a stream. Druxt finds this file by
     the entity's name in Drupal, and asks for what `druxt.query` lists with it. -->
<template>
  <div class="columns is-variable is-5">
    <div class="column is-8">
      <div class="os-stack">
        <article class="card os-article">
          <header class="os-top is-flex is-flex-direction-column">
            <EntityPicture :of="entity" field="field_event_image" />
            <h1 class="title is-2">{{ title }}</h1>
          </header>
          <!-- The card that says when is far down a phone's page. -->
          <p class="os-name is-hidden-tablet">{{ dates.long }}, {{ dates.hours }}</p>
          <RichText :field="entity.attributes.body" class="is-large" />
          <p class="os-line">
            <LikeButton :entity="entity" :what="title" /><KeepButton :entity="entity" />
          </p>
          <OwnerActions v-if="own" :entity="entity" kind="event" />
        </article>
        <Comments :entity="entity" field="field_event_comments" />
      </div>
    </div>
    <aside class="column">
      <div class="os-stack os-side">
        <section class="card">
          <div class="card-content os-list">
            <h2 class="is-sr-only">When and where</h2>
            <div class="os-row">
              <EventDate :event="entity" size="large" />
              <p>
                <span class="os-name">{{ dates.long }}</span
                ><template v-if="dates.until"><br />to {{ dates.until }}</template
                ><br />{{ dates.hours }}
              </p>
            </div>
            <p v-if="address.length">
              <template v-for="(line, index) in address"
                ><br v-if="index" :key="index" /><span :key="line" :class="{ 'os-name': !index }">{{
                  line
                }}</span></template
              >
            </p>
            <p><Visibility :of="entity" what="this event" /></p>
          </div>
        </section>
        <section class="card">
          <div class="card-content os-list">
            <h2 class="os-h mb-0">Organised by</h2>
            <div class="os-row">
              <Face v-bind="author" :size="48" /><PersonName :person="author" />
            </div>
            <NuxtLink v-if="group" class="os-row" :to="group.to">
              <Face v-bind="group" square :size="48" /><span class="os-name">{{ group.name }}</span>
            </NuxtLink>
          </div>
        </section>
        <MoreFromGroup :entity="entity" title="Also in this group" />
        <WritingNote file="components/druxt/entity/node/Event.vue" />
      </div>
    </aside>
  </div>
</template>

<script>
import { DruxtEntityMixin } from 'druxt-entity'
import content from '~/mixins/content'
import { eventDates } from '~/utils/dates'
import { groupOf } from '~/utils/social'

const COUNTRIES = { NL: 'Netherlands', US: 'United States' }

export default {
  mixins: [DruxtEntityMixin, content],
  druxt: {
    query: {
      include: [
        'field_event_image',
        'groups.field_group_image',
        'uid.profile_profiles.field_profile_image',
      ],
    },
  },
  head() {
    return { title: this.title }
  },
  computed: {
    address: ({ entity: { attributes } }) => {
      const place = attributes.field_event_address || {}
      return [
        attributes.field_event_location,
        place.address_line1,
        [place.locality, place.postal_code].filter(Boolean).join(' '),
        COUNTRIES[place.country_code] || place.country_code,
      ].filter(Boolean)
    },
    dates: ({ entity }) => eventDates(entity),
    group: ({ entity }) => groupOf(entity),
  },
}
</script>
