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
    state: own,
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

  test('that is pressed again before Drupal answers ends as it was pressed last', async () => {
    const answers = []
    const { axios, on, set, toggle } = store(
      (path, { liked }) =>
        new Promise((resolve) => {
          answers.push(() => resolve({ data: { count: liked ? 4 : 3, mine: liked } }))
        })
    )
    set({ p1: { count: 3, mine: false }, p2: { count: 0, mine: false } })
    // Two presses, of any of the buttons it has on a page.
    const done = [toggle(post), toggle(post)]
    expect(on('p1')).toEqual({ count: 3, mine: false })
    // Another thing does not wait for it.
    done.push(toggle({ ...post, id: 'p2' }))
    const asked = () => axios.post.mock.calls.map(([, { id, liked }]) => [id, liked])
    expect(asked()).toEqual([
      ['p1', true],
      ['p2', true],
    ])
    answers.splice(0).forEach((answer) => answer())
    await new Promise((resolve) => setTimeout(resolve))
    expect(asked().slice(2)).toEqual([['p1', false]])
    expect(on('p1').mine).toBe(false)
    done.push(toggle(post), toggle(post))
    expect(asked()).toHaveLength(3)
    answers.splice(0).forEach((answer) => answer())
    await Promise.all(done)
    expect(on('p1')).toEqual({ count: 3, mine: false })
    expect(asked()).toHaveLength(3)
    // The next press is sent as any other.
    toggle(post)
    expect(asked()).toHaveLength(4)
  })

  test('that is refused after one was taken is as Drupal had it last', async () => {
    let count = 0
    const { on, set, toggle } = store(async () => {
      if ((count += 1) === 2) throw new Error()
      return { data: { count: 5, mine: true } }
    })
    set({ p1: { count: 3, mine: false } })
    await Promise.all([toggle(post), toggle(post)])
    expect(on('p1')).toEqual({ count: 5, mine: true })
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
