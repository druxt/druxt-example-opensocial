// Two spaces, and everyone who is in neither: what each can find of the others,
// on every way into Drupal. It asks a Drupal that runs, and writes in it:
//
//   DRUPAL_URL=http://127.0.0.1:8888 node --test 'drupal/tests/*.test.mjs'
//
// The front end shows what Drupal gives, so all of this is asked of Drupal.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, test } from 'node:test'
import { comment, event, join, Reader, signIn, topic } from './drupal.mjs'

const WORD = 'zebrafish'
/** Open Social's own topic, which everyone reads and guests comment on. */
const SHARED = '/jsonapi/node/topic?filter[drupal_internal__nid]=3'

const readers = {}
/** What the first space has, by name. */
const made = {}
/** What nobody outside the first space may be sent: names, words and UUIDs. */
let secrets = []
/** What each of the others was sent before the first space had anything. */
const old = {}

const ok = (answer) => {
  assert.ok(answer.status < 300, `${answer.status} ${answer.text.slice(0, 400)}`)
  return answer.json && answer.json.data
}

/** Fails if an answer has anything of the first space's in it. */
const clean = (answer, what) => {
  for (const secret of secrets)
    assert.ok(!answer.text.includes(secret), `${what} has "${secret}" (${answer.status})`)
}

const outsiders = () =>
  ['visitor', 'chrishall', 'susanwilliams', 'benflorez', 'jannamiesner', 'other'].map(
    (name) => readers[name]
  )

/** Runs a check for each reader who is not in the first space. */
const forOutsiders = async (check) => {
  for (const reader of outsiders()) await check(reader)
}

/** Every list JSON:API has, and every view. */
const lists = async (reader) => {
  const { json } = await reader.ask('/jsonapi')
  return Object.keys(json.links)
    .filter((name) => /^[\w]+--[\w-]+$/.test(name))
    .map((name) => new URL(json.links[name].href))
    .map(({ pathname }) => pathname)
}

/** What a list says of shared things, without what changes from one time to the next. */
const shared = async (reader) =>
  (await reader.ask(`${SHARED}&include=uid,field_topic_type`)).json.data[0]

before(async () => {
  readers.visitor = new Reader('visitor')
  for (const name of ['chrishall', 'susanwilliams', 'benflorez', 'jannamiesner'])
    readers[name] = await signIn(name)
  readers.other = await join()
  // Everyone has read before anyone writes, so all their pages are kept.
  for (const reader of outsiders())
    old[reader.name] = {
      topic: await shared(reader),
      topics: (await reader.ask('/jsonapi/node/topic')).json.data.map(({ id }) => id),
      users: (await reader.ask('/jsonapi/user/user')).json.data.length,
    }

  readers.first = await join()
  readers.second = await join(readers.first.invite)
  const { first, second } = readers
  const [on] = (await first.ask(SHARED)).json.data
  made.topic = ok(await first.create(...(await topic(first, `A ${WORD} topic`, `About ${WORD}`))))
  made.event = ok(await first.create(...event(`A ${WORD} event`, `See ${WORD}`)))
  made.comment = ok(await first.create(...comment(made.topic, `First ${WORD}`)))
  made.reply = ok(await second.create(...comment(made.topic, `Second ${WORD}`)))
  made.onShared = ok(await first.create(...comment(on, `Shared ${WORD}`)))
  made.user = (await second.ask(`/jsonapi/user/user/${first.uuid}`)).json.data
  const { json } = await first.ask(
    '/jsonapi/profile/profile?sort=-created&page[limit]=50&include=uid'
  )
  made.profile = json.data.find(({ relationships }) => relationships.uid.data.id === first.uuid)
  secrets = [
    WORD,
    first.name,
    second.name,
    encodeURIComponent(first.name),
    second.uuid,
    ...Object.values(made).map(({ id }) => id),
  ]
})

describe('a guest who was invited', () => {
  test('reads all that the space has', async () => {
    const { second } = readers
    for (const { id, type } of Object.values(made))
      ok(await second.ask(`/jsonapi/${type.replace('--', '/')}/${id}`))
    const { json } = await second.ask('/jsonapi/node/topic?sort=-created')
    assert.equal(json.data[0].id, made.topic.id)
    const { nid } = { nid: made.topic.attributes.drupal_internal__nid }
    ok(await second.ask(`/router/translate-path?path=/node/${nid}`))
    const about = await second.ask(
      `/jsonapi/comment/comment?filter[entity_id.id]=${made.topic.id}&include=uid`
    )
    assert.equal(about.json.data.length, 2)
    assert.ok(about.text.includes(readers.first.name))
  })

  test('finds the first one’s comment under a shared topic', async () => {
    const [on] = (await readers.second.ask(SHARED)).json.data
    const { text } = await readers.second.ask(
      `/jsonapi/comment/comment?filter[entity_id.id]=${on.id}&page[limit]=50`
    )
    assert.ok(text.includes(`Shared ${WORD}`))
  })

  test('reads Open Social’s own topics as well', async () => {
    const { json } = await readers.second.ask('/jsonapi/node/topic')
    for (const id of old.chrishall.topics) assert.ok(json.data.some((one) => one.id === id))
  })
})

describe('everybody else', () => {
  test('is told that a thing is not there, as for one that never was', async () => {
    await forOutsiders(async (reader) => {
      for (const { id, type } of Object.values(made)) {
        const path = `/jsonapi/${type.replace('--', '/')}`
        const ends = ['', '?resourceVersion=rel:latest-version']
        if (type !== 'user--user') ends.push('?include=uid', '/uid', '/relationships/uid')
        for (const end of ends) {
          const answer = await reader.ask(`${path}/${id}${end}`)
          const none = randomUUID()
          const never = await reader.ask(`${path}/${none}${end}`)
          clean(
            { ...answer, text: answer.text.replaceAll(id, '') },
            `${reader.name}: ${path}${end}`
          )
          assert.equal(answer.status, never.status, `${reader.name}: ${path}${end}`)
          assert.equal(
            answer.text.replaceAll(id, none),
            never.text,
            `${reader.name}: ${path}${end}`
          )
          assert.equal(answer.status, 404)
        }
      }
    })
  })

  test('has nothing of it in any list or view', async () => {
    await forOutsiders(async (reader) => {
      for (const path of await lists(reader))
        clean(await reader.ask(path), `${reader.name}: ${path}`)
    })
  })

  test('has nothing of it in what a list brings with it', async () => {
    const paths = [
      '/jsonapi/comment/comment?include=uid.profile_profiles.field_profile_image,entity_id&page[limit]=50&sort=-created',
      '/jsonapi/node/topic?include=uid.profile_profiles,groups&sort=-created',
      '/jsonapi/node/event?include=uid&sort=-changed',
      '/jsonapi/user/user?include=profile_profiles&sort=-created',
      '/jsonapi/profile/profile?include=uid&page[limit]=50&sort=-created',
      '/jsonapi/profile/profile?include=field_profile_image.uid&page[limit]=50',
      `${SHARED}&include=uid,field_topic_type,groups`,
    ]
    await forOutsiders(async (reader) => {
      for (const path of paths) {
        const answer = await reader.ask(path)
        clean(answer, `${reader.name}: ${path}`)
        // Something left out has its address in here.
        assert.equal(answer.json.meta?.omitted, undefined, `${reader.name}: ${path}`)
      }
    })
  })

  test('finds nothing by a filter, a sort or a page', async () => {
    const { event: party, topic: subject, user } = made
    const nid = subject.attributes.drupal_internal__nid
    const name = encodeURIComponent(readers.first.name)
    const paths = [
      `/jsonapi/node/topic?filter[id]=${subject.id}`,
      `/jsonapi/node/topic?filter[drupal_internal__nid]=${nid}`,
      `/jsonapi/node/topic?filter[t][condition][path]=title&filter[t][condition][operator]=CONTAINS&filter[t][condition][value]=${WORD}`,
      `/jsonapi/node/event?filter[title]=${encodeURIComponent(party.attributes.title)}`,
      `/jsonapi/node/topic?filter[uid.name]=${name}`,
      `/jsonapi/node/topic?filter[uid.id]=${user.id}`,
      `/jsonapi/comment/comment?filter[entity_id.id]=${subject.id}`,
      `/jsonapi/comment/comment?filter[uid.id]=${user.id}`,
      `/jsonapi/user/user?filter[name]=${name}`,
      `/jsonapi/profile/profile?filter[uid.id]=${user.id}`,
    ]
    await forOutsiders(async (reader) => {
      for (const path of paths) {
        const answer = await reader.ask(path)
        assert.ok(!answer.json.data?.length, `${reader.name}: ${path}`)
        assert.equal(answer.json.meta?.omitted, undefined, `${reader.name}: ${path}`)
      }
      const page = await reader.ask('/jsonapi/node/topic?sort=-drupal_internal__nid&page[limit]=1')
      clean(page, `${reader.name}: the newest topic`)
      if (reader.name !== 'visitor') assert.equal(page.json.data.length, 1)
    })
  })

  test('has the same shared topic, with the same number of comments', async () => {
    await forOutsiders(async (reader) => {
      assert.deepEqual(await shared(reader), old[reader.name].topic, reader.name)
      const { json } = await reader.ask('/jsonapi/node/topic')
      assert.deepEqual(
        json.data.map(({ id }) => id),
        old[reader.name].topics,
        reader.name
      )
      const users = await reader.ask('/jsonapi/user/user')
      assert.equal(users.json.data.length, old[reader.name].users, reader.name)
    })
  })

  test('is told by the router that there is no such page', async () => {
    const pages = [
      `/node/${made.topic.attributes.drupal_internal__nid}`,
      `/node/${made.event.attributes.drupal_internal__nid}`,
      `/user/${readers.first.user.uid}`,
      `/user/${readers.first.user.uid}/topics`,
      `/comment/${made.comment.attributes.drupal_internal__cid}`,
      `/node/${made.topic.attributes.drupal_internal__nid}/edit`,
    ]
    await forOutsiders(async (reader) => {
      for (const page of pages) {
        const path = `/router/translate-path?path=${page}`
        const answer = await reader.ask(path)
        const never = await reader.ask(path.replace(/\d+/, '999999'))
        clean(answer, `${reader.name}: ${path}`)
        assert.equal(answer.status, never.status, `${reader.name}: ${path}`)
        assert.equal(answer.text.replace(/\/\d+/g, ''), never.text.replace(/\/\d+/g, ''))
      }
    })
  })

  test('has nothing of it in Drupal’s own pages', async () => {
    const nid = made.topic.attributes.drupal_internal__nid
    const uid = readers.first.user.uid
    const pages = [
      '/',
      '/stream',
      '/explore',
      '/all-topics',
      '/community-events',
      '/all-members',
      '/all-groups',
      '/node/3',
      '/user/2/topics',
      '/admin/people',
      '/admin/content',
      '/rss.xml',
      '/search/all',
      '/search/content',
      '/search/users',
    ]
    await forOutsiders(async (reader) => {
      for (const page of pages) clean(await reader.ask(page), `${reader.name}: ${page}`)
      for (const page of [
        `/node/${nid}`,
        `/user/${uid}`,
        `/user/${uid}/topics`,
        `/user/${uid}/stream`,
      ]) {
        const answer = await reader.ask(page)
        clean(answer, `${reader.name}: ${page}`)
        const never = await reader.ask(page.replace(/\d+/, '999999'))
        assert.equal(answer.status, never.status, `${reader.name}: ${page}`)
      }
    })
  })

  test('can’t write on it, change it or delete it', async () => {
    await forOutsiders(async (reader) => {
      const answer = await reader.create(...comment(made.topic, 'Hello'))
      assert.ok(answer.status >= 400, `${reader.name} wrote on it`)
      clean({ text: answer.text.replaceAll(made.topic.id, '') }, `${reader.name}: a comment`)
      const path = `/jsonapi/node/topic/${made.topic.id}`
      const data = { id: made.topic.id, type: 'node--topic', attributes: { title: 'Mine' } }
      const change = await reader.ask(path, { method: 'PATCH', body: { data } })
      assert.equal(change.status, 404, `${reader.name} changes it`)
      const removed = await reader.ask(path, { method: 'DELETE' })
      assert.equal(removed.status, 404, `${reader.name} deletes it`)
    })
    ok(await readers.first.ask(`/jsonapi/node/topic/${made.topic.id}`))
  })

  test('is not told by the space that there are others', async () => {
    const { json } = await readers.other.ask('/opensocial/guests')
    assert.deepEqual(json.people, [readers.other.uuid])
    assert.notEqual(json.invite, readers.first.invite)
    assert.deepEqual((await readers.visitor.ask('/opensocial/guests')).json, { guest: false })
  })
})

describe('what Drupal keeps', () => {
  const PATHS = [
    '/jsonapi/node/topic?sort=-created',
    '/jsonapi/comment/comment?sort=-created&include=uid',
    '/jsonapi/user/user?sort=-created',
    `${SHARED}&include=uid`,
    '/all-topics',
    '/node/3',
  ]

  test('does not go from the space to others, whoever asks first', async () => {
    const { first, second } = readers
    for (const path of PATHS) {
      // The space asks first here, twice, so there is something to keep.
      const own = await first.ask(path)
      assert.equal((await second.ask(path)).status, own.status)
      await forOutsiders(async (reader) => clean(await reader.ask(path), `${reader.name}: ${path}`))
    }
    // And here after everybody else, for something new.
    const more = ok(await first.create(...(await topic(first, `More ${WORD}`, 'Later'))))
    await forOutsiders((reader) => reader.ask(PATHS[0]))
    await forOutsiders((reader) => reader.ask(`/jsonapi/node/topic/${more.id}`))
    const { json } = await second.ask(PATHS[0])
    assert.equal(json.data[0].id, more.id)
    ok(await second.ask(`/jsonapi/node/topic/${more.id}`))
    await forOutsiders(async (reader) => clean(await reader.ask(PATHS[0]), reader.name))
  })

  test('is right when a guest changes and deletes', async () => {
    const { first, second } = readers
    const own = ok(await first.create(...comment(made.topic, 'Soon gone')))
    const path = `/jsonapi/comment/comment/${own.id}`
    ok(await second.ask(path))
    assert.equal((await first.ask(path, { method: 'DELETE' })).status, 204)
    assert.equal((await second.ask(path)).status, 404)
    assert.deepEqual(await shared(readers.chrishall), old.chrishall.topic)
  })
})

describe('two spaces', () => {
  test('are the same to each other', async () => {
    const { first, other, second } = readers
    const theirs = ok(await other.create(...(await topic(other, 'A pangolin topic', 'Pangolin'))))
    for (const reader of [first, second, readers.visitor, readers.benflorez]) {
      for (const path of [
        '/jsonapi/node/topic?sort=-created',
        '/jsonapi/user/user?sort=-created',
        '/all-topics',
      ])
        for (const secret of ['A pangolin topic', other.name, other.uuid])
          assert.ok(!(await reader.ask(path)).text.includes(secret), `${reader.name}: ${path}`)
      assert.equal((await reader.ask(`/jsonapi/node/topic/${theirs.id}`)).status, 404)
    }
    ok(await other.ask(`/jsonapi/node/topic/${theirs.id}`))
  })
})

// The last thing is to leave as little as there was.
after(async () => {
  const { first, other, second } = readers
  for (const reader of [first, second, other].filter(Boolean))
    for (const type of ['comment/comment', 'node/topic', 'node/event']) {
      const { json } = await reader.ask(`/jsonapi/${type}?filter[uid.id]=${reader.uuid}`)
      for (const { id } of json?.data || [])
        await reader.ask(`/jsonapi/${type}/${id}`, { method: 'DELETE' })
    }
})
