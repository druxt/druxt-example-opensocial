import { press } from '~/utils/guests'

// How many like each thing, by its UUID, and whether the reader does. Drupal
// says so with a guest's space, as a guest is the only one who can like.
export const state = () => ({ of: null })

export const mutations = {
  set: (state, likes) => (state.of = likes),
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
  /** Likes a thing, or takes the like back. It shows at once, and as it was if Drupal refuses. */
  async toggle({ commit, getters }, { id, type }) {
    const was = getters.on(id)
    const liked = !was.mine
    commit('change', { id, likes: { count: was.count + (liked ? 1 : -1), mine: liked } })
    try {
      commit('change', { id, likes: await press(this.$druxt.axios, 'like', { type, id, liked }) })
    } catch ({ message }) {
      commit('change', { id, likes: was })
      const text = `${liked ? 'Not liked' : 'Still liked'}. ${message}`
      commit('stay/set', { message: { text, failed: true } }, { root: true })
    }
  },
}
