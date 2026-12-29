<!-- The banner a visitor's home starts with. -->
<template>
  <section class="hero is-primary">
    <div class="hero-body">
      <div class="container">
        <div class="columns is-variable is-5 is-vcentered">
          <div class="column is-6-tablet is-7-desktop">
            <p class="title is-2 mb-4">{{ heading }}</p>
            <p v-for="line in rest" :key="line" class="is-size-5 mb-5">{{ line }}</p>
            <NuxtLink v-if="login" class="button is-medium is-white" :to="login">Log in</NuxtLink>
          </div>
          <div class="column">
            <EntityPicture class="card" :of="entity" field="field_hero_image" ratio="16 / 9" />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script>
import { getLinkUrl } from 'druxt'
import { DruxtEntityMixin } from 'druxt-entity'
import { words } from '~/utils/social'

export default {
  mixins: [DruxtEntityMixin],
  druxt: { query: { include: ['field_hero_image'] } },
  computed: {
    lines: ({ entity }) => words(entity.attributes.field_text_block).split('\n'),
    heading: ({ lines }) => lines[0],
    rest: ({ lines }) => lines.slice(1),
    // Its other link is to sign up, which a recording has no page for.
    login: ({ entity }) =>
      []
        .concat(entity.attributes.field_call_to_action_link || [])
        .map(getLinkUrl)
        .find((url) => /\/user\/login$/.test(url)),
  },
}
</script>
