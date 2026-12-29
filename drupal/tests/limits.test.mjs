// Who may write, what, and how much. It asks a Drupal that runs, and writes in
// it; how to run it is in drupal/README.md. The words that are refused, and what
// Drupal keeps, are in inside.php.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { before, describe, test } from 'node:test'
import {
  anAddress,
  askToJoin,
  comment,
  event,
  join,
  Reader,
  signIn,
  text,
  topic,
} from './drupal.mjs'

const JOIN = /The members of this demo only read\. Join as a guest to write\./
const SHARED = '/jsonapi/node/topic?filter[drupal_internal__nid]=3'

let guest
let on
/** The members of the demo, and somebody who is not signed in. */
let members

/** The errors of an answer, by the box each is about. */
const problems = (answer) =>
  Object.fromEntries(
    (answer.json?.errors || []).map(({ detail, source }) => [source?.pointer || '', detail])
  )

const change = (reader, { id, type }, attributes) =>
  reader.ask(`/jsonapi/${type.replace('--', '/')}/${id}`, {
    method: 'PATCH',
    body: { data: { id, type, attributes } },
  })

before(async () => {
  guest = await join()
  on = (await guest.ask(SHARED)).json.data[0]
  members = []
  for (const name of ['chrishall', 'susanwilliams', 'benflorez', 'jannamiesner'])
    members.push(await signIn(name))
})

describe('the demo’s own people', () => {
  test('are told to join, whatever they write', async () => {
    for (const member of members) {
      for (const one of [
        await topic(member, 'Hello', 'Hello'),
        event('Hello', 'Hello'),
        comment(on, 'Hello'),
      ]) {
        const answer = await member.create(...one)
        assert.equal(answer.status, 403, `${member.name}: ${one[0]}`)
        assert.match(answer.text, JOIN, `${member.name}: ${one[0]}`)
      }
    }
  })

  test('change and delete nothing, not even their own', async () => {
    for (const member of members) {
      const { json } = await member.ask(`/jsonapi/node/topic?filter[uid.name]=${member.name}`)
      const { json: people } = await member.ask(`/jsonapi/user/user?filter[name]=${member.name}`)
      for (const thing of [on, ...json.data, ...people.data]) {
        const label = `${member.name}: ${thing.type}`
        // JSON:API has no way at all to write a person here, which is 405.
        const refused = thing.type === 'user--user' ? 405 : 403
        const changed = await change(
          member,
          thing,
          thing.type === 'user--user' ? { mail: 'a@b.test' } : { title: 'Mine' }
        )
        assert.equal(changed.status, refused, label)
        const path = `/jsonapi/${thing.type.replace('--', '/')}/${thing.id}`
        assert.equal((await member.ask(path, { method: 'DELETE' })).status, refused, label)
      }
    }
  })

  test('are refused by Drupal’s other ways to write as well', async () => {
    const [chris] = members
    const pages = ['/node/add/topic', '/node/3/edit', '/user/2/edit', '/group/add']
    for (const page of pages) {
      const { status, text } = await chris.ask(page)
      assert.ok([403, 404].includes(status), `${page}: ${status} ${text.slice(0, 4000)}`)
    }
  })

  test('leave a visitor as they were, who has no account to write with', async () => {
    const visitor = new Reader('visitor')
    const answer = await visitor.create(...event('Hello', 'Hello'))
    assert.ok([401, 403].includes(answer.status), String(answer.status))
  })
})

describe('what a guest writes', () => {
  const refused = [
    ['a link', 'See https://example.com', /links/],
    ['an address with no scheme', 'See example.com/club', /links/],
    ['an address of email', 'Write to me@example.org', /links/],
    ['a disguised link', 'See example [dot] com', /links/],
    ['a refused word', 'What a load of sh1t', /other words/],
    ['a line that is too long', 'a'.repeat(121), /under 120/],
  ]

  test('is refused at the box it is in', async () => {
    for (const [what, words, reason] of refused) {
      const [type, attributes] = event(words, words.length > 120 ? 'a'.repeat(2001) : words)
      const found = problems(
        await guest.create(type, { ...attributes, field_event_location: words })
      )
      for (const box of ['title', 'body', 'field_event_location']) {
        const pointer = Object.keys(found).find((name) => name.includes(`/${box}`))
        assert.ok(pointer, `${what}: ${box}: ${JSON.stringify(found)}`)
        const expected = box === 'body' && words.length > 120 ? /under 2000/ : reason
        assert.match(found[pointer], expected, `${what}: ${box}`)
      }
    }
  })

  test('is plain text', async () => {
    const [type, attributes] = event('Tea', '')
    for (const body of [
      text('<strong>Hello</strong>'),
      text('<a href="/">Hello</a>'),
      text('<img src="x" onerror="alert(1)">'),
      text('Hello [~benflorez]'),
      { value: 'Hello', format: 'mail_html' },
      { value: 'Hello', format: 'full_html' },
    ]) {
      const answer = await guest.create(type, { ...attributes, body })
      assert.equal(answer.status, 422, `${JSON.stringify(body)}: ${answer.status}`)
    }
  })

  test('is checked in a comment, and when it changes', async () => {
    const said = await guest.create(...comment(on, 'See www.example.com'))
    assert.equal(said.status, 422)
    const mine = await guest.create(...(await topic(guest, 'Tea', 'Tea at four. It is <3 hours')))
    // A sign that is not a tag is fine, but it goes as text.
    assert.ok([201, 422].includes(mine.status))
    const plain = await guest.create(...(await topic(guest, 'Tea', 'Tea at four.\nBring a cup.')))
    assert.equal(plain.status, 201, plain.text.slice(0, 300))
    const worse = await change(guest, plain.json.data, { title: 'www.example.com' })
    assert.equal(worse.status, 422)
    const better = await change(guest, plain.json.data, { title: 'Tea at five' })
    assert.equal(better.status, 200, better.text.slice(0, 300))
  })

  test('has only the fields of the site’s forms', async () => {
    const [type, attributes, relationships] = await topic(guest, 'Tea', 'Tea')
    const [boss] = (await guest.ask('/jsonapi/user/user?filter[name]=benflorez')).json.data
    for (const more of [
      { path: { alias: '/about' } },
      { status: false },
      { promote: true },
      { sticky: true },
      { created: '2020-01-01T00:00:00+00:00' },
    ]) {
      const answer = await guest.create(type, { ...attributes, ...more }, relationships)
      assert.equal(answer.status, 403, JSON.stringify(more))
    }
    const uid = { data: { type: 'user--user', id: boss.id } }
    const other = await guest.create(type, attributes, { ...relationships, uid })
    assert.equal(other.status, 403)
  })

  test('is a topic, an event or a comment, and nothing else yet', async () => {
    for (const one of [
      ['post--post', { field_post: 'Hello' }],
      ['group--flexible_group', { label: 'Mine' }],
      ['user--user', { name: 'Mine' }],
      ['file--file', { filename: 'a.png' }],
    ])
      assert.ok([403, 405].includes((await guest.create(...one)).status), one[0])
    const me = { type: 'user--user', id: guest.uuid }
    for (const attributes of [
      { name: 'Admin' },
      { mail: 'a@example.test' },
      { pass: { value: 'x' } },
    ])
      assert.equal((await change(guest, me, attributes)).status, 405)
  })

  test('stops after as many times as the settings say', async () => {
    const busy = await join()
    for (let at = 0; at < 20; at++) {
      const answer = await busy.create(...comment(on, `Number ${at}`))
      assert.equal(answer.status, 201, `${at}: ${answer.text.slice(0, 300)}`)
    }
    const last = await busy.create(...comment(on, 'One more'))
    assert.equal(last.status, 422)
    assert.match(last.text, /Wait/)
    // Another guest of the same space has their own count.
    const friend = await join(busy.invite)
    assert.equal((await friend.create(...comment(on, 'Hello'))).status, 201)
  })
})

describe('joining', () => {
  test('is refused after ten guests from one address, whatever it says before it', async () => {
    const address = anAddress()
    const answers = []
    // All ten are of one IPv6 network, which is one visitor.
    for (let at = 0; at < 10; at++)
      answers.push((await askToJoin('', address.replace('::1', `::${at + 1}`))).status)
    assert.deepEqual(answers, Array(10).fill(200))
    const more = await askToJoin('', address)
    assert.equal(more.status, 429)
    assert.match((await more.json()).message, /address/)
    assert.equal((await askToJoin('', `${anAddress()}, ${address}`)).status, 429)
    assert.equal((await askToJoin('')).status, 200)
  })

  test('is refused when a space is full, or an invite is nobody’s', async () => {
    const first = await join()
    for (let at = 1; at < 10; at++) await join(first.invite)
    const full = await askToJoin(first.invite)
    assert.equal(full.status, 409)
    assert.match((await full.json()).message, /full/)
    const { json } = await first.ask('/opensocial/guests')
    assert.equal(json.people.length, 10)
    for (const invite of ['x', randomUUID(), `${first.invite.slice(0, -1)}`])
      assert.equal((await askToJoin(invite)).status, 404)
    assert.equal((await askToJoin('x'.repeat(101))).status, 400)
  })

  test('is not for a page that a browser has open', async () => {
    for (const headers of [
      { origin: 'https://example.com' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': 'same-origin' },
    ])
      assert.equal((await askToJoin('', anAddress(), headers)).status, 403)
    const form = { 'content-type': 'application/x-www-form-urlencoded' }
    assert.equal((await askToJoin('', anAddress(), form)).status, 415)
    const cookie = guest.cookie
    assert.equal((await askToJoin('', anAddress(), { cookie })).status, 403)
  })

  test('answers as a login does, and gives the invite to nobody else', async () => {
    const answer = await askToJoin('')
    const json = await answer.json()
    assert.deepEqual(Object.keys(json).sort(), ['csrf_token', 'current_user', 'logout_token'])
    assert.match(json.current_user.name, /^[A-Z][a-z]+ [A-Z][a-z]+$/)
    assert.match(answer.headers.get('set-cookie'), /HttpOnly/i)
  })

  test('ends with a logout, and the account with it', async () => {
    const leaver = await join()
    const answer = await askToJoin('')
    const json = await answer.json()
    const reader = new Reader(
      json.current_user.name,
      json,
      answer.headers
        .getSetCookie()
        .map((one) => one.split(';')[0])
        .join('; ')
    )
    const left = await reader.ask(`/user/logout?_format=json&token=${json.logout_token}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
    })
    assert.equal(left.status, 204)
    assert.equal((await reader.ask('/opensocial/guests')).json.guest, false)
    assert.equal((await leaver.ask('/opensocial/guests')).json.guest, true)
  })
})
