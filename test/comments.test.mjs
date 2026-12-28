import { describe, expect, jest, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const { actions, mutations, state } = await load('store/comments.js')

const entity = { type: 'node--topic', id: 't1', attributes: { drupal_internal__nid: 3 } }
const sent = { type: 'comment--comment', id: 'c1' }

/** The store and the site around it, with what Drupal does. */
const store = ({ create = async () => ({ data: { data: sent } }), remove = async () => {} }) => {
  const own = state()
  const messages = []
  return {
    own,
    messages,
    run: (name, payload) =>
      actions[name].call(
        { $druxt: { createResource: jest.fn(create) }, $list: async () => [], $remove: remove },
        {
          state: own,
          commit: (type, value) =>
            type === 'stay/set' ? messages.push(value.message) : mutations[type](own, value),
        },
        payload
      ),
  }
}
const refuse = async () => {
  throw Object.assign(new Error(), {
    response: { data: { errors: [{ detail: 'a: Too long.' }] } },
  })
}

describe('a comment', () => {
  const comment = { entity, field: 'field_topic_comments', text: 'Hello' }

  test('shows while it is on its way, and can be undone', async () => {
    const { messages, own, run } = store({})
    mutations.write(own, { id: 't1', text: 'Hello' })
    const done = run('send', comment)
    expect(own.sending).toEqual([{ id: 't1', text: 'Hello' }])
    expect(own.drafts.t1).toBe('')
    await done
    expect(own.sending).toEqual([])
    expect(own.changes).toBe(1)
    const last = messages.pop()
    expect(last).toMatchObject({ text: 'Comment sent to Drupal', action: 'comments/undo' })

    await run('undo', last.payload)
    expect(own.changes).toBe(2)
    expect(own.drafts.t1).toBe('Hello')
    expect(messages.pop()).toEqual({ text: 'Comment deleted' })
  })

  test('that is refused goes back in the box, before what was typed since', async () => {
    const { messages, own, run } = store({ create: refuse })
    mutations.write(own, { id: 't1', text: 'Hello' })
    const done = run('send', comment)
    mutations.write(own, { id: 't1', text: 'More' })
    await done
    expect(own.drafts.t1).toBe('Hello\nMore')
    expect(own.sending).toEqual([])
    expect(messages.pop()).toEqual({
      text: 'Comment not sent. Too long.',
      label: 'Try again',
      action: 'comments/send',
      payload: comment,
      failed: true,
    })
    // Trying again takes only its own words out of the box.
    const again = run('send', comment)
    expect(own.drafts.t1).toBe('More')
    await again
  })

  test('that cannot be deleted says so', async () => {
    const { messages, own, run } = store({ remove: refuse })
    await run('undo', { comment: sent, entity, text: 'Hello' })
    expect(messages.pop()).toMatchObject({ text: 'Comment not deleted. Too long.', failed: true })
    expect(own.drafts.t1).toBeUndefined()
  })
})
