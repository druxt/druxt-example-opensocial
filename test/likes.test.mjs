import { describe, expect, jest, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const { actions, getters, mutations, state } = await load('store/likes.js')

const post = { type: 'post--post', id: 'p1' }

/** The store, with what Drupal says to a press. */
const store = (post) => {
  const own = state()
  const messages = []
  const axios = { post: jest.fn(post) }
  const context = {
    commit: (type, value) =>
      type === 'stay/set' ? messages.push(value.message) : mutations[type](own, value),
    getters: { on: (id) => getters.on(own)(id) },
  }
  return {
    axios,
    messages,
    on: context.getters.on,
    set: (likes) => mutations.set(own, likes),
    toggle: (entity) => actions.toggle.call({ $druxt: { axios } }, context, entity),
  }
}

describe('a like', () => {
  test('shows at once, and then what Drupal counts', async () => {
    const { axios, on, set, toggle } = store(async () => ({ data: { count: 5, mine: true } }))
    expect(on('p1')).toEqual({ count: 0, mine: false })
    set({ p1: { count: 3, mine: false } })
    const done = toggle(post)
    expect(on('p1')).toEqual({ count: 4, mine: true })
    await done
    expect(on('p1')).toEqual({ count: 5, mine: true })
    const [path, asked, { headers }] = axios.post.mock.calls[0]
    expect(path).toBe('/opensocial/guests/like?_format=json')
    expect(asked).toEqual({ type: 'post--post', id: 'p1', liked: true })
    expect(headers).toEqual({ 'Content-Type': 'application/json' })
  })

  test('that is there already is taken back', async () => {
    const { axios, set, toggle } = store(async () => ({ data: { count: 0, mine: false } }))
    set({ p1: { count: 1, mine: true } })
    await toggle(post)
    expect(axios.post.mock.calls[0][1].liked).toBe(false)
  })

  test.each([
    [{ response: { data: { message: 'Wait.' } } }, 'Not liked. Wait.'],
    [{}, 'Not liked. That did not work. Try again.'],
  ])('that Drupal refuses is as it was, and says why: %j', async (error, text) => {
    const { messages, on, set, toggle } = store(async () => {
      throw Object.assign(new Error(), error)
    })
    set({ p1: { count: 2, mine: false } })
    await toggle(post)
    expect(on('p1')).toEqual({ count: 2, mine: false })
    expect(messages).toEqual([{ text, failed: true }])
  })
})
