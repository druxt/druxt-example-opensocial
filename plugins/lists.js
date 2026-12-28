import Vue from 'vue'
import { queryFor } from '~/utils/queries'
import { each } from '~/utils/social'

// Nuxt holds a component that fetches back for 200 ms, even when Druxt has its
// data already. Without that, a page Druxt knows is there at once.
Vue.mixin({ fetchDelay: 0 })

/**
 * `this.$list('node--topic')`: all of a kind that the reader may read, each with
 * what its card shows.
 *
 * The browser asks through Druxt's store, which keeps the answer for the next
 * page. The server asks Drupal each time. What it fetched goes to the browser
 * with the page once, and not a second time in the store.
 */
export default ({ $druxt, store }, inject) => {
  inject('list', async (type, filter, fresh = false) => {
    const query = queryFor(type, filter)
    const answer = process.client
      ? await store.dispatch('druxt/getCollection', { type, query, bypassCache: fresh })
      : await $druxt.getCollection(type, query)
    return each(answer)
  })
}
