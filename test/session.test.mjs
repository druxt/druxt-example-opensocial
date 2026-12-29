import { afterEach, describe, expect, jest, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const { createSession } = await load('server/session.js')
const { addressOf } = await load('server/address.js')

afterEach(() => delete process.env.PROXIES)

/** Drupal's login, logout and guests. A name that is not its own password is refused. */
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
    const { invite, name = 'Quiet Raffle', pass = name } = JSON.parse(body)
    if (invite === 'old') return new Response('{}', { status: 404 })
    if (invite === 'busy') return new Response('{}', { status: 429 })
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

  test('tells Drupal which address asks, as the host has it and not the visitor', async () => {
    process.env.PROXIES = '1'
    const { ask, handle } = open()
    const passed = { 'x-forwarded-for': '198.51.100.7, 192.0.2.1' }
    await login(handle, 'name=chrishall&pass=chrishall', passed)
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

describe('joining as a guest', () => {
  const ours = { 'sec-fetch-site': 'same-origin' }
  const press = (handle, body, headers = ours) =>
    send(handle, '/join', { body, method: 'POST', ...headers })

  test('starts the session of a new account, and ends the one there was', async () => {
    const { ask, handle, live } = open()
    const member = await send(handle, '/?reader=chrishall')
    const guest = await press(handle, 'invite=abc&to=/all-topics', { ...ours, cookie: jar(member) })
    expect(guest.status).toBe(303)
    expect(guest.headers.Location).toBe('/all-topics')
    expect(jar(guest)).toContain('SESSab12=Quiet Raffle-')
    expect([...live.values()].map(({ name }) => name)).toEqual(['Quiet Raffle'])
    const [address, { body }] = ask.mock.calls[1]
    expect(address).toBe('http://drupal.test/opensocial/guests/join?_format=json')
    expect(JSON.parse(body)).toEqual({ invite: 'abc' })
  })

  test.each([
    ['an old invite', 'invite=old', 'ended'],
    ['too many guests', 'invite=busy', 'often'],
  ])('leaves a reader as they were after %s', async (name, body, why) => {
    const { handle, live } = open()
    const member = await send(handle, '/?reader=chrishall')
    const answer = await press(handle, body, { ...ours, cookie: jar(member) })
    expect(new URL(answer.headers.Location, 'http://a.test').searchParams.get('refused')).toBe(why)
    expect(answer.cookies).toEqual([])
    expect(live.size).toBe(1)
  })

  test.each([
    ['of another site', { 'sec-fetch-site': 'cross-site' }],
    ['of a site beside this one', { 'sec-fetch-site': 'same-site' }],
    ['of another site, in an old browser', { origin: 'http://a.test', host: 'b.test' }],
    ['that does not say', { host: 'b.test' }],
  ])('refuses a form %s', async (name, headers) => {
    const { ask, handle } = open()
    const answer = await press(handle, '', headers)
    expect(answer.headers.Location).toBe('/join?refused=other&own=1')
    expect(ask).not.toHaveBeenCalled()
  })

  test.each([
    ['the invite and the page', 'invite=busy&to=/3?a=1', 'often&to=%2F3%3Fa%3D1#busy'],
    ['that there was no invite', 'name=&to=/', 'other&own=1'],
    ['no invite that has ended', 'invite=old&to=/3', 'ended&to=%2F3&own=1'],
    ['no page of another site', 'invite=busy&to=//a.test', 'often&to=%2Fa.test#busy'],
    ['no more than an invite', 'invite=bu%0D%0Asy&to=/', 'other#bu%0D%0Asy'],
  ])('that failed can be tried again, with %s', async (name, body, left) => {
    const ask = jest.fn(async (address, { body: sent }) => {
      const { invite } = JSON.parse(sent)
      return new Response('{}', { status: { busy: 429, old: 404 }[invite] || 503 })
    })
    const { headers } = await press(createSession('http://drupal.test', ask), body)
    expect(headers.Location).toBe(`/join?refused=${left}`)
  })

  test('never sends the browser to another site', async () => {
    const { headers } = await press(open().handle, 'to=//example.com')
    expect(headers.Location).toBe('/example.com')
  })

  test('takes a press and not a link', async () => {
    const { ask, handle } = open()
    const { next } = await send(handle, '/join')
    expect(next).toHaveBeenCalledWith()
    const bar = await send(handle, '/?reader=guest')
    expect(bar.headers.Location).toBe('/join?own=1')
    expect(ask).not.toHaveBeenCalled()
  })
})

describe('the address of a visitor', () => {
  const asked = (passed) => ({
    headers: { 'x-forwarded-for': passed },
    socket: { remoteAddress: '10.0.0.1' },
  })

  test.each([
    ['is the connection, with no proxy to believe', '192.0.2.1', undefined, '10.0.0.1'],
    ['is the connection, with a host that says it has none', '192.0.2.1', '0', '10.0.0.1'],
    ['is what the one proxy saw', '203.0.113.9, 192.0.2.1', 1, '192.0.2.1'],
    ['is what the first of two saw', '203.0.113.9, 192.0.2.1, 10.0.0.2', '2', '192.0.2.1'],
    ['is the connection, when there are fewer than there should be', '192.0.2.1', 2, '10.0.0.1'],
    ['is the connection, when the header has no address', 'unknown', 1, '10.0.0.1'],
    ['can be of IPv6', '2001:db8::1', 1, '2001:db8::1'],
  ])('%s', (name, passed, proxies, address) =>
    expect(addressOf(asked(passed), proxies)).toBe(address)
  )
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
