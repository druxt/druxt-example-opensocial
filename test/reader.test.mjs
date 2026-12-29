import { readFileSync } from 'node:fs'
import { describe, expect, jest, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const { actions, getters, mutations, state } = await load('store/reader.js')

const failed = (status) => Object.assign(new Error('No'), status && { response: { status } })
const GUEST = { guest: true, invite: 'abc', people: ['u1'] }

/** The store, with what Drupal says to each request. An error is what it failed with. */
const store = ({ guests, me = 'u1' }) => {
  const own = state()
  const say = (answer) => {
    if (answer instanceof Error) throw answer
    return { data: answer }
  }
  const druxt = {
    settings: {},
    axios: {
      get: jest.fn(async (path) =>
        path === '/opensocial/guests'
          ? say(guests())
          : say(me instanceof Error ? me : { meta: { links: me && { me: { meta: { id: me } } } } })
      ),
    },
    getResource: async (type, id) => ({
      data: { id, attributes: { name: 'a', display_name: 'A' } },
    }),
  }
  const context = {
    commit: (type, value) => mutations[type.split('/').pop()](own, value),
    dispatch: async (name, value) => actions[name].call({ $druxt: druxt }, context, value),
    state: own,
  }
  return {
    own,
    ask: (name, value) => context.dispatch(name, value),
    can: () => ({ joins: getters.joins(own), writes: getters.writes(own) }),
  }
}

describe('who writes', () => {
  test.each([
    ['a member, where Drupal has no guests', failed(404), { joins: false, writes: true }],
    ['a member, where something else answers', '<html>', { joins: false, writes: true }],
    ['a member, where Drupal has guests', { guest: false }, { joins: true, writes: false }],
    ['a guest', GUEST, { joins: false, writes: true }],
    ['a member, when Drupal fails to say', failed(503), { joins: false, writes: false }],
    ['a member, when Drupal is not reached', failed(), { joins: false, writes: false }],
  ])('%s', async (name, guests, expected) => {
    const { ask, can, own } = store({ guests: () => guests })
    await ask('ask', true)
    expect(own.person.name).toBe('A')
    expect(can()).toEqual(expected)
  })

  test('nobody, before Drupal has said', () => {
    expect(store({}).can()).toEqual({ joins: false, writes: false })
  })
})

test('a guest whose account fails to load has no space without a name', async () => {
  const { ask, can, own } = store({ guests: () => GUEST, me: failed(503) })
  await ask('ask', true)
  expect(own).toMatchObject({ guests: null, person: null, space: null })
  // Joining again would lose the space they have.
  expect(can()).toEqual({ joins: false, writes: false })
})

test('a visitor is not read, and can join', async () => {
  const { ask, can, own } = store({ guests: () => ({ guest: false }), me: failed(500) })
  await ask('ask', false)
  expect(own.uuid).toBe('')
  expect(can()).toEqual({ joins: true, writes: false })
})

describe('the people of a space', () => {
  test('are asked for again, for one who joined since', async () => {
    let answer = GUEST
    const { ask, own } = store({ guests: () => answer })
    await ask('ask', true)
    answer = { ...GUEST, people: ['u1', 'u2'] }
    await ask('askPeople')
    expect(own.space).toEqual({ invite: 'abc', people: ['u1', 'u2'] })
    // The session ended somewhere else. The page is still theirs until it loads again.
    answer = { guest: false }
    await ask('askPeople')
    expect(own.space.people).toEqual(['u1', 'u2'])
  })

  test('are asked for by nobody else', async () => {
    const guests = jest.fn(() => ({ guest: false }))
    const { ask } = store({ guests })
    await ask('ask', true)
    await ask('askPeople')
    expect(guests).toHaveBeenCalledTimes(1)
  })
})

// Compose gives the site's port to everyone, with no proxy that would add an
// address. The image's own number is for Lagoon.
test('the containers believe no address that a visitor sends', () => {
  const compose = readFileSync(new URL('../docker-compose.yml', import.meta.url), 'utf8')
  const app = compose.slice(compose.indexOf('\n  app:\n'), compose.indexOf('\nvolumes:\n'))
  expect(app).toContain("- '3000:3000'")
  expect(app).toMatch(/^ {6}PROXIES: \$\{PROXIES:-0\}$/m)
})
