// What stays while the pages change. It is in the open page's memory and nowhere
// else, so another reader, who gets a whole new page, finds nothing of it.
export const state = () => ({
  // The topic or event kept open: its type, ID, title and address.
  kept: null,
  keptOpen: false,
  // Whether a topic is being written.
  draft: false,
  draftOpen: false,
  finding: false,
  message: null,
})

export const mutations = {
  set: (state, changes) => Object.assign(state, changes),
}
