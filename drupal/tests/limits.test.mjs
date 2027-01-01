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
  post,
  Reader,
  signIn,
  text,
  topic,
} from './drupal.mjs'

const JOIN = /The members of this demo only read\. Join as a guest to write\./
const GROUPS = '/jsonapi/group/flexible_group?sort=drupal_internal__id'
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
        post('Hello'),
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

  test('like nothing, and join and leave no group', async () => {
    const [group] = (await members[0].ask(GROUPS)).json.data
    for (const member of members) {
      for (const [what, thing] of [
        ['like', on],
        ['member', group],
      ])
        for (const state of [true, false]) {
          const answer = await member.press(what, thing, state)
          assert.equal(answer.status, 403, `${member.name}: ${what}`)
          assert.match(answer.text, JOIN, `${member.name}: ${what}`)
        }
      // Drupal's own button is a plain link.
      assert.equal((await member.ask('/like_and_dislike/node/like/3')).status, 403)
    }
  })

  test('are refused by Drupal’s other ways to write as well', async () => {
    const [chris] = members
    const pages = [
      '/node/add/topic',
      '/node/3/edit',
      '/post/add/post',
      '/post/2/edit',
      '/user/2/edit',
      '/group/add',
    ]
    for (const page of pages) {
      const { status, text } = await chris.ask(page)
      assert.ok([403, 404].includes(status), `${page}: ${status} ${text.slice(0, 4000)}`)
    }
  })

  test('leave a visitor as they were, who has no account to write with', async () => {
    const visitor = new Reader('visitor')
    const answer = await visitor.create(...event('Hello', 'Hello'))
    assert.ok([401, 403].includes(answer.status), String(answer.status))
    for (const what of ['like', 'member'])
      assert.equal((await visitor.press(what, on, true)).status, 403)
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
    const posted = await guest.create(...post('See www.example.com'))
    assert.equal(posted.status, 422)
    assert.match(Object.keys(problems(posted))[0], /field_post/)
    const mine = await guest.create(...(await topic(guest, 'Tea', 'Tea at four. It is <3 hours')))
    // A sign that is not a tag is fine.
    assert.equal(mine.status, 201, mine.text.slice(0, 300))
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

  test('is a post of plain text, for the community or a group they are in', async () => {
    const poster = await join()
    const groups = (await poster.ask(GROUPS)).json.data
    const [group] = groups
    const [person] = (await poster.ask('/jsonapi/user/user?filter[name]=benflorez')).json.data
    const [type, attributes] = post('Hello')
    assert.equal((await poster.create(...post('Tea at four.\nBring a cup.'))).status, 201)
    assert.equal((await poster.create(...post('Hello', undefined, '1'))).status, 201)
    const long = await poster.create(...post(`<b>One</b> ${'tea '.repeat(400)}`))
    assert.equal(long.status, 201, long.text.slice(0, 300))
    // A tag is words here, as a post has no format.
    assert.match(long.json.data.attributes.field_post.processed, /^<p>&lt;b&gt;One/)
    const html = { value: '<b>One</b>', format: 'basic_html' }
    assert.equal((await poster.create(...post(html))).status, 422)
    // In no group, to one person, for a group they are not in, and in one.
    for (const one of [
      post('Hello', undefined, '3'),
      post('Hello', undefined, '0'),
      post('Hello', group),
      post('Hello', group, '3'),
      post('Hello', groups[4], '3'),
      post('a'.repeat(2001)),
      post('Hello [~benflorez]'),
    ]) {
      const answer = await poster.create(...one)
      assert.equal(answer.status, 422, `${JSON.stringify(one)}: ${answer.text.slice(0, 300)}`)
    }
    const to = { field_recipient_user: { data: { type: 'user--user', id: person.id } } }
    assert.equal((await poster.create(type, attributes, to)).status, 403)
    const picture = await poster.create('post--photo', attributes)
    assert.equal(picture.status, 405)

    assert.deepEqual((await poster.press('member', group, true)).json, { member: true })
    const said = await poster.create(...post('Hello', group))
    assert.equal(said.status, 201, said.text.slice(0, 300))
    // Not for more readers than the group has, and not moved to another.
    assert.equal((await poster.create(...post('Hello', group, '1'))).status, 422)
    const { id } = said.json.data
    const moved = await poster.ask(`/jsonapi/post/post/${id}`, {
      method: 'PATCH',
      body: { data: { id, type, relationships: post('', groups[1])[2] } },
    })
    assert.equal(moved.status, 422)
    assert.equal((await change(poster, said.json.data, { field_post: 'Tea' })).status, 200)
    const gone = await poster.ask(`/jsonapi/post/post/${id}`, { method: 'DELETE' })
    assert.equal(gone.status, 204)
  })

  test('is that, a topic, an event or a comment, and nothing else', async () => {
    for (const one of [
      ['vote--like', { value: 1 }],
      ['group_content--flexible_group-group_membership', {}],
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

describe('what a guest presses', () => {
  test('is one of the things there are, and says what it is for', async () => {
    const [group] = (await guest.ask(GROUPS)).json.data
    const type = { 'content-type': 'application/json' }
    const send = (what, body, headers = type) =>
      guest.ask(`/opensocial/guests/${what}?_format=json`, { method: 'POST', headers, body })
    const like = { type: on.type, id: on.id, liked: true }
    for (const body of [{}, [], 'yes', { ...like, liked: 'yes' }, { ...like, id: 3 }])
      assert.equal((await send('like', body)).status, 400, JSON.stringify(body))
    for (const body of [
      { ...like, id: randomUUID() },
      { ...like, type: 'node--event' },
      { ...like, type: 'no_such--thing' },
      { ...like, type: 'node' },
    ])
      assert.equal((await send('like', body)).status, 404, JSON.stringify(body))
    // A person and a group are not among what Open Social has likes on.
    for (const thing of [group, { type: 'user--user', id: guest.uuid }])
      assert.equal((await guest.press('like', thing, true)).status, 403, thing.type)
    assert.equal((await guest.press('member', on, true)).status, 400)
    // Another site's page has no token, and can't send JSON.
    assert.equal((await send('like', like, { ...type, 'x-csrf-token': '' })).status, 403)
    const form = { 'content-type': 'application/x-www-form-urlencoded' }
    assert.equal((await send('like', like, form)).status, 415)
    assert.equal((await guest.ask('/like_and_dislike/node/like/3')).status, 403)
  })

  test('stops after as many times as the settings say, and not what they write', async () => {
    const busy = await join()
    for (let at = 0; at < 60; at++) {
      const answer = await busy.press('like', on, at % 2 === 0)
      assert.equal(answer.status, 200, `${at}: ${answer.text.slice(0, 300)}`)
    }
    const last = await busy.press('like', on, true)
    assert.equal(last.status, 429)
    assert.match(last.json.message, /Wait/)
    const [group] = (await busy.ask(GROUPS)).json.data
    assert.equal((await busy.press('member', group, true)).status, 429)
    assert.equal((await busy.create(...post('Hello'))).status, 201)
    const friend = await join(busy.invite)
    assert.equal((await friend.press('like', on, true)).status, 200)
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
