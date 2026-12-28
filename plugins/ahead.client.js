import Vue from 'vue'
import { commentsOf } from '~/utils/queries'

// Gets the next page ready when a link to it is pointed at or focused. Druxt's
// own stores keep what comes, so a click has nothing left to wait for.

const STREAM = ['node--topic', 'node--event', 'post--post', 'post--photo', 'comment--post_comment']
const GROUP = 'group--flexible_group'
const MEMBERS = 'group_content--flexible_group-group_membership'

/** The lists that each page shows. */
const LISTS = [
  [/^\/$/, STREAM],
  [/^\/group\//, [...STREAM, GROUP, MEMBERS]],
  [/^\/all-topics/, ['node--topic']],
  [/^\/community-events/, ['node--event']],
  [/^\/all-groups/, [GROUP]],
  [/^\/all-members/, ['profile--profile']],
]

/** The name Druxt looks for a wrapper by: `DruxtEntityNodeTopic`. */
const nameOf = (...parts) =>
  parts.join('-').replace(/(?:^|[^a-z0-9]+)([a-z0-9])/gi, (all, letter) => letter.toUpperCase())

/** A component's options. The built site gets a wrapper's script when it is first asked for. */
const optionsOf = (component) => component.options || component()

export default ({ app: { $links, $list }, store }) => {
  const asked = new Set()

  /** A page that Drupal's router knows: the entity or the view, and its wrapper. */
  const route = async (path) => {
    const { props } = await store.dispatch('druxtRouter/getRoute', path)
    const { displayId, type, uuid, viewId } = props || {}
    if (viewId) {
      const wrapper = Vue.component(nameOf('druxt-view', viewId, displayId))
      if (wrapper) optionsOf(wrapper)
      return store.dispatch('druxt/views/getResults', { viewId, displayId, query: '' })
    }
    const wrapper = uuid && Vue.component(nameOf('druxt-entity', type))
    if (!wrapper) return null
    // The wrapper says what comes with the entity, as it does for DruxtEntity.
    const { include } = (await optionsOf(wrapper)).druxt.query
    const query = `include=${include}`
    const nid = path.split('/')[2]
    return Promise.all([
      store.dispatch('druxt/getResource', { type, id: uuid, query }),
      $list('comment--comment', commentsOf({ attributes: { drupal_internal__nid: nid } })),
      $list(type),
    ])
  }

  const ready = ({ target }) => {
    const link = target.closest && target.closest('a[href]')
    const { path } = (link && !link.target && $links.resolve(link.getAttribute('href')).to) || {}
    if (!path || asked.has(path)) return
    asked.add(path)
    const [, lists = []] = LISTS.find(([pattern]) => pattern.test(path)) || []
    const druxt = /^\/(node\/\d+|all-\w+|community-events)$/.test(path)
    // The page itself asks again for what fails here, and says so.
    Promise.all([...lists.map((type) => $list(type)), druxt && route(path)]).catch(() =>
      asked.delete(path)
    )
  }
  for (const name of ['mouseover', 'focusin', 'touchstart'])
    document.addEventListener(name, ready, { passive: true })
}
