import { press } from '~/utils/guests'

// How many like each thing, by its UUID, and whether the reader does. Drupal
// says so with a guest's space, as a guest is the only one who can like.
// `busy` has the things that a press is on its way to Drupal for.
export const state = () => ({ busy: {}, of: null })

export const mutations = {
  set: (state, likes) => (state.of = likes),
  busy: (state, { id, busy }) => (state.busy = { ...state.busy, [id]: busy }),
  change: (state, { id, likes }) => (state.of = { ...state.of, [id]: likes }),
}

const NONE = { count: 0, mine: false }

export const getters = {
  on:
    ({ of }) =>
    (id) =>
      (of || {})[id] || NONE,
}

export const actions = {
  /**
   * Likes a thing, or takes the like back. It shows at once, and as Drupal has
   * it if Drupal refuses. Drupal is asked once at a time for each thing, as two
   * answers can come in the wrong order. What is pressed meanwhile, on any of
   * its buttons, is sent after.
   */
  async toggle({ commit, getters, state }, { id, type }) {
    let kept = getters.on(id)
    const { count, mine } = kept
    commit('change', { id, likes: { count: count + (mine ? -1 : 1), mine: !mine } })
    if (state.busy[id]) return
    commit('busy', { id, busy: true })
    let liked
    try {
      while (liked !== getters.on(id).mine) {
        liked = getters.on(id).mine
        kept = await press(this.$druxt.axios, 'like', { type, id, liked })
      }
    } catch ({ message }) {
      const text = `${liked ? 'Not liked' : 'Still liked'}. ${message}`
      commit('stay/set', { message: { text, failed: true } }, { root: true })
    }
    commit('change', { id, likes: kept })
    commit('busy', { id, busy: false })
  },
}
