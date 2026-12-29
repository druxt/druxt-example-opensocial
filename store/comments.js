import { commentsOf } from '~/utils/queries'
import { commentOf, reasonOf } from '~/utils/writing'

// The comments a member writes, by the ID of what they are on. They are kept
// here and not in the page, so a page can go while one is on its way.
export const state = () => ({
  drafts: {},
  sending: [],
  // Why Drupal refused one, until it is written again.
  problems: {},
  // Goes up when Drupal has other comments than before.
  changes: 0,
})

export const mutations = {
  write(state, { id, problem = '', text }) {
    state.drafts = { ...state.drafts, [id]: text }
    state.problems = { ...state.problems, [id]: problem }
  },
  start: (state, one) => state.sending.push(one),
  end: (state, one) => (state.sending = state.sending.filter((other) => other !== one)),
  changed: (state) => state.changes++,
}

/** The words of two drafts, one after the other. */
const both = (...texts) => texts.filter(Boolean).join('\n')

export const actions = {
  /** Sends a comment, and says how it went. If Drupal refuses it, its words go back in the box. */
  async send({ commit, state }, { entity, field, text }) {
    const { id } = entity
    const say = (message) => commit('stay/set', { message }, { root: true })
    const one = { id, text }
    commit('start', one)
    commit('write', { id, text: (state.drafts[id] || '').replace(text, '').trim() })
    say(null)
    try {
      const { data } = await this.$druxt.createResource(commentOf(text, { entity, field }))
      // The new list is there before the words on their way go.
      await this.$list('comment--comment', commentsOf(entity), true).catch(() => {})
      commit('changed')
      say({
        text: 'Comment sent to Drupal',
        label: 'Undo',
        action: 'comments/undo',
        payload: { comment: data.data, entity, text },
      })
    } catch (error) {
      const problem = reasonOf((error.response || {}).data)
      commit('write', { id, problem, text: both(text, state.drafts[id]) })
      say({
        text: `Comment not sent. ${problem}`,
        label: 'Try again',
        action: 'comments/send',
        payload: { entity, field, text },
        failed: true,
      })
    }
    commit('end', one)
  },

  /** Deletes a comment that was just sent, and puts its words back in the box. */
  async undo({ commit, state }, { comment, entity, text }) {
    const say = (message) => commit('stay/set', { message }, { root: true })
    try {
      await this.$remove(comment)
      commit('changed')
      commit('write', { id: entity.id, text: both(text, state.drafts[entity.id]) })
      say({ text: 'Comment deleted' })
    } catch (error) {
      say({
        text: `Comment not deleted. ${reasonOf((error.response || {}).data)}`,
        label: 'Try again',
        action: 'comments/undo',
        payload: { comment, entity, text },
        failed: true,
      })
    }
  },
}
