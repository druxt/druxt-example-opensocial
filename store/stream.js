// How much of a stream shows. Kept while a reader goes to another page and back.
export const state = () => ({ shown: 10 })

export const mutations = {
  more(state) {
    state.shown += 10
  },
}
