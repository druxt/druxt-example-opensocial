import { describe, expect, jest, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const { createSession } = await load('server/session.js')

/** Drupal's login and logout. A name that is not its own password is refused. */
const drupal = () => {
  const live = new Map()
  let count = 0
  const ask = jest.fn(async (address, { body, headers }) => {
    const { pathname, searchParams } = new URL(address)
    // Long enough for the requests of a test to cross.
    await new Promise((resolve) => setTimeout(resolve, 5 * (3 - (count % 3))))
    if (pathname === '/user/logout') {
      const session = /SESSab12=([^;]+)/.exec(headers.cookie)[1]
      if (live.get(session)?.token === searchParams.get('token')) live.delete(session)
      return new Response(null, { status: 204 })
    }
    const { name, pass } = JSON.parse(body)
    if (!name || name !== pass) return new Response('{}', { status: 400 })
    const session = `${name}-${(count += 1)}`
    live.set(session, { name, token: `bye-${session}` })
    return new Response(JSON.stringify({ logout_token: `bye-${session}` }), {
      headers: [
        [
          'set-cookie',
          `SESSab12=${session}; Domain=drupal.test; Max-Age=200000; Path=/; HttpOnly; SameSite=None`,
        ],
        ['set-cookie', 'other=1; Path=/'],
      ],
    })
  })
  return { ask, live }
}

/** One request to the middleware, and what came of it. */
const send = async (handle, url, { body, method = 'GET', ...headers } = {}) => {
  const req = {
    headers,
    method,
    url,
    socket: {},
    async *[Symbol.asyncIterator]() {
      if (body) yield body
    },
  }
  const set = {}
  let ended = false
  const res = { setHeader: (name, value) => (set[name] = value), end: () => (ended = true) }
  const next = jest.fn()
  await handle(req, res, next)
  return { cookies: set['Set-Cookie'] || [], ended, headers: set, next, status: res.statusCode }
}

const open = (backend = drupal()) => ({
  ...backend,
  handle: createSession('http://drupal.test', backend.ask),
})

/** The cookies a browser would send back. */
const jar = ({ cookies }) =>
  cookies
    .filter((cookie) => !/Max-Age=0/.test(cookie))
    .map((cookie) => cookie.split(';')[0])
    .join('; ')

describe('reading as someone', () => {
  test("signs in, and gives the browser Drupal's own session on this site", async () => {
    const { handle, live } = open()
    const answer = await send(handle, '/all-topics?a=1&reader=chrishall')
    expect(answer).toMatchObject({ ended: true, status: 303 })
    expect(answer.headers.Location).toBe('/all-topics?a=1')
    expect(answer.headers['Cache-Control']).toBe('no-store')
    expect(answer.cookies).toEqual([
      'SESSab12=chrishall-1; Max-Age=200000; Path=/; HttpOnly; SameSite=Lax',
      'opensocial-logout=bye-chrishall-1; Path=/; HttpOnly; SameSite=Lax',
    ])
    expect(live.get('chrishall-1').name).toBe('chrishall')
  })

  test('ends the session there was, in Drupal too', async () => {
    const { handle, live } = open()
    const first = await send(handle, '/?reader=chrishall')
    const second = await send(handle, '/?reader=susanwilliams', { cookie: jar(first) })
    expect([...live.values()].map(({ name }) => name)).toEqual(['susanwilliams'])
    expect(jar(second)).toContain('susanwilliams')
    expect(second.cookies.filter((cookie) => cookie.startsWith('SESS'))).toHaveLength(1)
  })

  test('a visitor has no session', async () => {
    const { handle, live } = open()
    const member = await send(handle, '/?reader=chrishall')
    const visitor = await send(handle, '/?reader=visitor', { cookie: `a=b; ${jar(member)}` })
    expect(live.size).toBe(0)
    expect(jar(visitor)).toBe('')
    expect(visitor.cookies.map((cookie) => cookie.split('=')[0])).toEqual([
      'SESSab12',
      'opensocial-logout',
    ])
  })

  test('never gives one reader the session of another, when all ask at once', async () => {
    const { handle } = open()
    const people = ['chrishall', 'susanwilliams', 'visitor', 'benflorez', 'susanwilliams']
    const answers = await Promise.all(people.map((id) => send(handle, `/?reader=${id}`)))
    answers.forEach((answer, index) => {
      const cookies = jar(answer)
      if (people[index] === 'visitor') return expect(cookies).toBe('')
      expect(cookies).toContain(`SESSab12=${people[index]}-`)
      expect(cookies).toContain(`opensocial-logout=bye-${people[index]}-`)
    })
    expect(new Set(answers.map(jar)).size).toBe(5)
  })

  test.each([
    ['//example.com/a?reader=visitor', '/example.com/a'],
    ['///example.com?reader=visitor', '/example.com'],
    ['/\\example.com?reader=visitor', '/example.com'],
  ])('never sends the browser to another site: %s', async (url, to) => {
    const { headers } = await send(open().handle, url)
    expect(new URL(headers.Location, 'http://site.test').origin).toBe('http://site.test')
    expect(headers.Location).toBe(to)
  })

  test.each([
    ['someone the bar has not', '/?reader=admin', {}],
    ['no one', '/all-topics', {}],
    ['a write', '/jsonapi/node/topic?reader=chrishall', { method: 'POST' }],
  ])('leaves a request that names %s', async (name, url, options) => {
    const { ask, handle } = open()
    const { ended, next } = await send(handle, url, options)
    expect(next).toHaveBeenCalledWith()
    expect(ended).toBe(false)
    expect(ask).not.toHaveBeenCalled()
  })

  test('a session Drupal has forgotten ends in the browser all the same', async () => {
    const ask = jest.fn().mockRejectedValue(new Error('gone'))
    const { cookies, status } = await send(
      createSession('http://drupal.test', ask),
      '/?reader=visitor',
      { cookie: 'SESSab12=old' }
    )
    expect(status).toBe(303)
    expect(cookies).toEqual(['SESSab12=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax'])
  })
})

describe('the login page', () => {
  const login = (handle, body, headers) =>
    send(handle, '/user/login', { body, method: 'POST', ...headers })

  test('signs in with a name and a password', async () => {
    const answer = await login(open().handle, 'name=michelleclark&pass=michelleclark')
    expect(answer.headers.Location).toBe('/')
    expect(jar(answer)).toContain('SESSab12=michelleclark-1')
  })

  test('tells Drupal which address asks, when the host does', async () => {
    const { ask, handle } = open()
    await login(handle, 'name=chrishall&pass=chrishall', { 'x-forwarded-for': '192.0.2.1' })
    await login(handle, 'name=chrishall&pass=chrishall')
    const [first, second] = ask.mock.calls.map(([, { headers }]) => headers)
    expect(first['x-forwarded-for']).toBe('192.0.2.1')
    expect(second).not.toHaveProperty('x-forwarded-for')
  })

  test.each([
    ['a wrong password', 'name=chrishall&pass=no'],
    ['nothing', ''],
    ['more than a form has', `name=${'a'.repeat(20000)}`],
  ])('says so when Drupal refuses %s', async (name, body) => {
    const answer = await login(open().handle, body)
    expect(answer.headers.Location).toBe('/user/login?refused=1')
    expect(jar(answer)).toBe('')
  })
})

describe('the cookies', () => {
  test.each([
    ['over https', { 'x-forwarded-proto': 'https' }, '; SameSite=Lax; Secure'],
    [
      "in a frame on another site's page",
      { 'sec-fetch-dest': 'iframe' },
      '; SameSite=None; Secure; Partitioned',
    ],
  ])('say where they may go %s', async (name, headers, end) => {
    const { cookies } = await send(open().handle, '/?reader=chrishall', headers)
    expect(cookies).toHaveLength(2)
    for (const cookie of cookies) expect(cookie.endsWith(end)).toBe(true)
  })
})
