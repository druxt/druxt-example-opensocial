<!-- Open Social's main menu, as Drupal gives it to this reader. A visitor's
     has no members in it. "Explore" there only opens the links below it, so
     they are all in one row here. -->
<template>
  <div class="os-links">
    <component
      :is="link.to ? 'NuxtLink' : 'a'"
      v-for="{ icon, link, text, url } in links"
      :key="url"
      class="navbar-item"
      :class="{ 'is-here': url === here }"
      :aria-current="url === here ? (url === $route.path ? 'page' : 'true') : null"
      v-bind="link"
      ><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg>{{ text }}</component
    >
  </div>
</template>

<script>
import { DruxtMenuMixin, getMenuLinkUrl } from 'druxt-menu'
import { sectionOf } from '~/utils/sections'

// The bar at the bottom of a phone has a drawing over each word.
const ICONS = {
  '/': 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  '/all-groups':
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 19c0-7 12-7 12 0M16 11a2.5 2.5 0 1 0 0-5M17 14c3 0 4 2 4 5',
  '/community-events': 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  '/all-topics': 'M4 5h16v11h-9l-4 4v-4H4z',
  '/all-members': 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-9 16-9 16 0',
}

/** A menu's links, at whatever depth. */
const flat = (items) => items.flatMap(({ children, entity }) => [entity, ...flat(children || [])])
/** "All groups" is "Groups" in a row this short. */
const short = (title) => title.replace(/^All (.)/, (all, first) => first.toUpperCase())

export default {
  mixins: [DruxtMenuMixin],
  computed: {
    here: ({ $route, $store }) => sectionOf($route.path, $store.state.druxtRouter),
    links: ({ $links, items }) =>
      flat(items)
        .map(({ attributes }) => ({
          text: short(attributes.title),
          url: getMenuLinkUrl(attributes),
        }))
        // Open Social's own front page of everything, which this site has as its home.
        .filter(({ url }) => url && url !== '/explore')
        // A page of this site has a `to`, and another address a `href`.
        .map(({ text, url }) => ({ icon: ICONS[url], link: $links.resolve(url), text, url })),
  },
}
</script>
