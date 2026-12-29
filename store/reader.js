import { introOf, person } from '~/utils/social'

// Who is reading, as Drupal says. This store is made again for each page the
// server draws, so it never has another reader's.
export const state = () => ({
  // The name they sign in with, and their UUID. A visitor has neither.
  account: '',
  uuid: '',
  // What the pages show of them.
  person: null,
  intro: '',
  // Whether this Drupal makes guests. The mock does not.
  guests: false,
  // A guest's own space: the invite to it, and the UUIDs of who is in it.
  space: null,
})

export const mutations = {
  set: (state, reader) => Object.assign(state, reader),
}

export const getters = {
  /** The name a sentence uses. A guest's two words are one name. */
  first: ({ person, space }) => {
    const { name = '' } = person || {}
    return space ? name : name.split(' ')[0]
  },
  /** Whether they can write. Where there are guests, nobody else can. */
  writes: ({ guests, space, uuid }) => !!uuid && (!guests || !!space),
  /** Whether they would have to join as a guest to write. */
  joins: ({ guests, space }) => guests && !space,
}

export const actions = {
  /** Asks whether there are guests here, and for a guest's own space. Without the module there is no such address. */
  async askGuests({ commit }) {
    const { data } = await this.$druxt.axios.get('/opensocial/guests')
    const { guest, invite, people } = data
    if (typeof guest !== 'boolean') return
    commit('set', { guests: true, space: guest ? { invite, people } : null })
  },

  /** Asks Drupal who the request's session belongs to. */
  async read({ commit }) {
    const { data: entry } = await this.$druxt.axios.get(this.$druxt.settings.endpoint || '/jsonapi')
    const { me } = (entry.meta || {}).links || {}
    if (!me) return
    const user = await this.$druxt.getResource(
      'user--user',
      me.meta.id,
      'include=profile_profiles.field_profile_image'
    )
    const profile = (user.included || []).find(({ type }) => type === 'profile--profile') || {}
    commit('set', {
      account: user.data.attributes.name,
      uuid: user.data.id,
      person: person(user.data, user.included),
      intro: introOf(profile),
    })
  },
}
