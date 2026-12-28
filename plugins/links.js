import Vue from 'vue'
import { getFrontendUrl, resolveLink } from 'druxt'
import { siteLinks } from '~/utils/links'

// Links inside the HTML Drupal sends are plain links, and each one would load
// the whole site again. A component that shows such HTML gives its clicks to
// this, and a link to one of the site's own pages then changes the page.
Vue.prototype.$followLink = function (event) {
  const to = this.$links.clicked(event)
  if (!to) return
  event.preventDefault()
  this.$router.push(to)
}

// A link an editor wrote with the site's full address is still a page of it, so
// the rules need to know both addresses: Drupal's, and the one a reader is on.
export default ({ $druxt, ssrContext }, inject) => {
  const { baseUrl, proxy } = $druxt.settings
  inject(
    'links',
    siteLinks(resolveLink, {
      baseUrl,
      filesProxy: (proxy || {}).files,
      frontendUrl: getFrontendUrl(ssrContext),
    })
  )
}
