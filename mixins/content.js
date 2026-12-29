import { authorOf, excerpt, isOwn, pageOf } from '~/utils/social'

/**
 * What the site's wrappers read from a topic, an event or a post. Each goes
 * with Druxt's own DruxtEntityMixin, which gives them the `entity`.
 */
export default {
  computed: {
    author: ({ entity }) => authorOf(entity) || { name: 'A member' },
    own: ({ $store, entity }) =>
      $store.getters['reader/writes'] && isOwn(entity, $store.state.reader.uuid),
    summary: ({ entity }) => excerpt(entity.attributes.body),
    title: ({ entity }) => entity.attributes.title,
    to: ({ entity }) => pageOf(entity),
  },
}
