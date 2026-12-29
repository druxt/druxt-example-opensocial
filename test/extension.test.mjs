import { describe, expect, test } from '@jest/globals'

import extension from '../mock/extension.mjs'

const ME = {
  id: 'uuid-5',
  links: { self: { href: 'http://drupal.test/jsonapi/user/user/uuid-5' } },
}

/** A mock with this in it: each address, and what it answers. */
const mock = (answers = {}) => {
  const kept = new Map()
  const asked = []
  return {
    asked,
    state: { get: (key) => kept.get(key), set: (key, value) => kept.set(key, value) },
    drupal: {
      handle: (method, address, headers) => {
        const url = new URL(address, 'http://drupal.test')
        asked.push([method, url.pathname, Object.fromEntries(url.searchParams), headers])
        return { status: 200, body: JSON.stringify({ data: answers[url.pathname] || [] }) }
      },
    },
  }
}

const send = (backend, method, path, answer, { cookie, query = {} } = {}) =>
  extension.answer(
    {
      ...backend,
      method,
      path,
      query,
      headers: cookie ? { Cookie: cookie } : {},
      url: new URL(`http://drupal.test${path}`),
    },
    () => ({ status: 200, headers: {}, ...answer })
  )

const login = (backend, session, uid, answer = {}) =>
  send(backend, 'POST', '/user/login', {
    headers: { 'Set-Cookie': [`SESSabc1=${session}; Path=/`] },
    body: { current_user: { uid } },
    ...answer,
  })

describe('who is asking', () => {
  const entry = { body: { data: [], links: { self: 'here' }, meta: { kept: true } } }

  test('the entry point names the member a session belongs to', () => {
    const backend = mock({ '/jsonapi/user/user': [ME] })
    login(backend, 'one', '5')
    const { body } = send(backend, 'GET', '/jsonapi', entry, { cookie: 'a=b; SESSabc1=one' })
    expect(body.meta).toEqual({
      kept: true,
      links: { me: { meta: { id: 'uuid-5' }, href: ME.links.self.href } },
    })
    expect(body.links).toEqual({ self: 'here' })
    expect(backend.asked[0]).toEqual([
      'GET',
      '/jsonapi/user/user',
      { 'filter[drupal_internal__uid]': '5' },
      { Cookie: 'a=b; SESSabc1=one' },
    ])
  })

  test('reads an answer that is text, with no meta of its own', () => {
    const backend = mock({ '/jsonapi/user/user': [ME] })
    login(backend, 'one', '5', { body: '{"current_user":{"uid":"5"}}' })
    const { body } = send(backend, 'GET', '/jsonapi', { body: '{}' }, { cookie: 'SESSabc1=one' })
    expect(body.meta.links.me.meta.id).toBe('uuid-5')
  })

  test.each([
    ['a visitor', {}],
    ['a session nobody has', { cookie: 'SESSabc1=other' }],
  ])('names nobody for %s', (name, options) => {
    const backend = mock({ '/jsonapi/user/user': [ME] })
    login(backend, 'one', '5')
    expect(send(backend, 'GET', '/jsonapi', entry, options).body).toBe(entry.body)
  })

  test('names nobody once the session has ended', () => {
    const backend = mock()
    login(backend, 'one', '5')
    const { body } = send(backend, 'GET', '/jsonapi', entry, { cookie: 'SESSabc1=one' })
    expect(body).toBe(entry.body)
  })

  test('a login that is refused, or gives no session, is not remembered', () => {
    const backend = mock({ '/jsonapi/user/user': [ME] })
    login(backend, 'one', '5', { status: 400 })
    login(backend, 'one', '5', { headers: undefined })
    const { body } = send(backend, 'GET', '/jsonapi', entry, { cookie: 'SESSabc1=one' })
    expect(body).toBe(entry.body)
  })

  test('leaves an error as it is', () => {
    const backend = mock({ '/jsonapi/user/user': [ME] })
    login(backend, 'one', '5')
    const failed = { status: 500, body: 'no' }
    expect(send(backend, 'GET', '/jsonapi', failed, { cookie: 'SESSabc1=one' }).body).toBe('no')
  })
})

describe('the page of what a member writes', () => {
  const missing = { status: 404, headers: { a: 'b' }, body: 'none' }
  const route = (backend, path, answer = missing) =>
    send(backend, 'GET', '/router/translate-path', answer, { query: { path } })

  test.each(['topic', 'event'])('a new %s has one', (bundle) => {
    const node = { id: 'uuid-30', attributes: { title: 'New' } }
    const answer = route(mock({ [`/jsonapi/node/${bundle}`]: [node] }), '/node/30')
    expect(answer).toMatchObject({
      status: 200,
      headers: { a: 'b' },
      body: {
        resolved: 'http://drupal.test/node/30',
        entity: { type: 'node', bundle, id: '30', uuid: 'uuid-30' },
        label: 'New',
        jsonapi: { individual: `http://drupal.test/jsonapi/node/${bundle}/uuid-30` },
      },
    })
  })

  test('leaves what nobody wrote, or this reader may not read', () => {
    expect(route(mock(), '/node/30')).toEqual(missing)
  })

  test('leaves a page the recording has, and other addresses', () => {
    const backend = mock()
    expect(route(backend, '/node/3', { status: 200, body: 'recorded' }).body).toBe('recorded')
    expect(route(backend, '/about')).toEqual(missing)
    expect(route(backend, undefined)).toEqual(missing)
    expect(backend.asked).toEqual([])
  })
})

test('leaves every other request as it is', () => {
  const answer = { status: 201, body: 'made' }
  expect(send(mock(), 'POST', '/jsonapi/node/topic', answer)).toMatchObject(answer)
})
