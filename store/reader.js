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
})

export const mutations = {
  set: (state, reader) => Object.assign(state, reader),
}

export const getters = {
  /** The name a sentence uses. */
  first: ({ person }) => ((person || {}).name || '').split(' ')[0],
}

export const actions = {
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
