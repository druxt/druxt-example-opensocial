import { introOf, person } from '~/utils/social'

/** Where the guests' module answers. nuxt.config.js has it for the browser. */
const GUESTS = '/opensocial/guests'

// Who is reading, as Drupal says. This store is made again for each page the
// server draws, so it never has another reader's.
export const state = () => ({
  // The name they sign in with, and their UUID. A visitor has neither.
  account: '',
  uuid: '',
  // What the pages show of them.
  person: null,
  intro: '',
  // Whether this Drupal makes guests. The mock does not. It is null until Drupal
  // has said, and stays so when it can't.
  guests: null,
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
  writes: ({ guests, space, uuid }) => !!uuid && (guests === false || !!space),
  /** Whether they would have to join as a guest to write. */
  joins: ({ guests, space }) => !!guests && !space,
}

export const actions = {
  /** Asks who the page is for. What Drupal fails to say leaves the page with less, and never breaks it. */
  async ask({ commit, dispatch, state }, signedIn) {
    await Promise.all(
      ['askGuests', signedIn && 'read']
        .filter(Boolean)
        .map((action) => dispatch(action).catch(() => {}))
    )
    // A guest with no name is nobody a page can show, and must not join twice.
    if (state.space && !state.person) commit('set', { guests: null, space: null })
  },

  /** Asks whether there are guests here, and for a guest's own space and the likes in it. Without the module there is no such address. */
  async askGuests({ commit }) {
    const { data } = await this.$druxt.axios.get(GUESTS).catch((error) => {
      if ((error.response || {}).status !== 404) throw error
      return { data: {} }
    })
    const { guest, invite, likes, people } = data
    if (typeof guest !== 'boolean') return commit('set', { guests: false })
    commit('set', { guests: true, space: guest ? { invite, people } : null })
    commit('likes/set', guest ? likes || {} : null, { root: true })
  },

  /** Asks who is in a guest's space by now. */
  async askPeople({ commit, state: { space } }) {
    if (!space) return
    const { data } = await this.$druxt.axios.get(GUESTS)
    if (data.guest) commit('set', { space: { ...space, people: data.people } })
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
