// Two spaces, and everyone who is in neither: what each can find of the others,
// on every way into Drupal. It asks a Drupal that runs, and writes in it:
//
//   DRUPAL_URL=http://127.0.0.1:8888 node --test 'drupal/tests/*.test.mjs'
//
// Drupal makes the lines of its own streams at its cron. With DRUPAL_CRON, a
// command that runs it, those are tested as well:
//
//   DRUPAL_CRON='vendor/bin/drush cron' DRUPAL_URL=... node --test ...
//
// The front end shows what Drupal gives, so all of this is asked of Drupal.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { after, before, describe, test } from 'node:test'
import { comment, event, join, post, Reader, signIn, topic, wordsOf } from './drupal.mjs'

const WORD = 'zebrafish'
/** Open Social's own topic, which everyone reads and guests comment on. */
const SHARED = '/jsonapi/node/topic?filter[drupal_internal__nid]=3'

/** Another that everyone reads, visitors too, which 13 of the demo's people like. */
const LIKED = '/jsonapi/node/topic?filter[drupal_internal__nid]=8'
/** The posts of the home stream and of groups. Drupal lets nobody filter these. */
const POSTS = '/jsonapi/post/post?page[limit]=50'
const GROUPS = '/jsonapi/group/flexible_group?sort=drupal_internal__id'
const MEMBERS = '/jsonapi/group_content/flexible_group-group_membership?page[limit]=50'

/** Drupal's own pages that have streams, members, likes and numbers of them. */
const PAGES = [
  '/',
  '/explore',
  '/all-groups',
  '/all-members',
  '/all-topics',
  '/community-events',
  '/group/1/stream',
  '/group/1/about',
  '/group/1/members',
  '/group/1/topics',
  '/group/2/stream',
  '/group/5/stream',
  '/user/2/stream',
  '/user/2/groups',
  '/user/5/stream',
  '/post/2',
  '/node/3',
  '/node/8',
  '/notifications',
]
/** The JSON:API lists behind the site's streams, groups and people. */
const LISTS = [POSTS, '/jsonapi/post/photo', MEMBERS, GROUPS]

const CRON = process.env.DRUPAL_CRON
const cron = () => CRON && spawnSync(CRON, { shell: true })

const readers = {}
/** What the first space has, by name. */
const made = {}
/** What is everyone's, and the first space did something with. */
const things = {}
/** What nobody outside the first space may be sent: names, words and UUIDs. */
let secrets = []
/** What each of the others was sent before the first space had anything. */
const old = {}

const ok = (answer) => {
  assert.ok(answer.status < 300, `${answer.status} ${answer.text.slice(0, 400)}`)
  return answer.json && answer.json.data
}

/** The same, for an answer that is not JSON:API's. */
const sayOf = (answer) => {
  ok(answer)
  return answer.json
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

const idsOf = ({ json }) => json.data.map(({ id }) => id)

/** All that a reader has of what is shared, as words and lists. */
const look = async (reader) => {
  const seen = {}
  for (const page of PAGES) {
    const answer = await reader.ask(page)
    assert.ok(answer.status < 500, `${reader.name}: ${page}: ${answer.status}`)
    seen[page] = `${answer.status} ${wordsOf(answer)}`.replaceAll('?check_logged_in=1', '')
  }
  for (const list of LISTS) seen[list] = (await reader.ask(list)).json.data
  return seen
}

/** Fails if anything of that is another than before the first space did a thing. */
const unchanged = async (reader, when = '') => {
  const seen = await look(reader)
  for (const [path, before] of Object.entries(old[reader.name].all)) {
    const [was, now] = [before, seen[path]].map((one) => JSON.stringify(one))
    // The part that differs, as a page is long.
    const at = [...was].findIndex((letter, index) => letter !== now[index])
    const part = (text) => text.slice(Math.max(0, at - 80), at + 160)
    assert.ok(was === now, `${reader.name}: ${path} ${when}: ${part(was)} BUT NOW ${part(now)}`)
  }
}
const allUnchanged = (when) => Promise.all(outsiders().map((reader) => unchanged(reader, when)))

/** What a list says of shared things, without what changes from one time to the next. */
const shared = async (reader) =>
  (await reader.ask(`${SHARED}&include=uid,field_topic_type`)).json.data[0]

before(async () => {
  readers.visitor = new Reader('visitor')
  for (const name of ['chrishall', 'susanwilliams', 'benflorez', 'jannamiesner'])
    readers[name] = await signIn(name)
  readers.other = await join()
  // Another space's guest in the same group, who sees its members.
  const [group] = (await readers.other.ask(GROUPS)).json.data
  ok(await readers.other.press('member', group, true))
  // What waits for the cron from before is done, so that nothing else changes.
  cron()
  // Drupal counts what is new to them, and the first look at the list ends that.
  for (const reader of outsiders()) await reader.ask('/notifications')
  // Everyone has read before anyone writes, so all their pages are kept.
  for (const reader of outsiders())
    old[reader.name] = {
      topic: await shared(reader),
      topics: (await reader.ask('/jsonapi/node/topic')).json.data.map(({ id }) => id),
      users: (await reader.ask('/jsonapi/user/user')).json.data.length,
      all: await look(reader),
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
  // The first joins a group and the second does not. Both like things.
  made.post = ok(await first.create(...post(`A ${WORD} post`)))
  ok(await first.press('member', group, true))
  made.groupPost = ok(await first.create(...post(`A ${WORD} group post`, group)))
  made.membersPost = ok(await first.create(...post(`A ${WORD} members post`, group, '3')))
  const [liked] = (await first.ask(LIKED)).json.data
  const sharedPost = (await first.ask(POSTS)).json.data.find(
    ({ attributes }) => attributes.drupal_internal__id === 2
  )
  Object.assign(things, { group, liked, sharedPost })
  for (const thing of [liked, sharedPost, on, made.topic, made.post, made.comment])
    ok(await first.press('like', thing, true))
  for (const thing of [liked, made.topic]) ok(await second.press('like', thing, true))
  cron()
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
    for (const [name, { id, type }] of Object.entries(made))
      if (name !== 'membersPost') ok(await second.ask(`/jsonapi/${type.replace('--', '/')}/${id}`))
    // That one is for the members of the group, and the second has not joined.
    const path = `/jsonapi/post/post/${made.membersPost.id}`
    ok(await readers.first.ask(path))
    assert.equal((await second.ask(path)).status, 403)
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
        if (type === 'post--post') ends.push('?include=user_id', '/user_id')
        else if (type !== 'user--user') ends.push('?include=uid', '/uid', '/relationships/uid')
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
      `${MEMBERS}&filter[entity_id.id]=${user.id}`,
      `${MEMBERS}&filter[uid.id]=${user.id}`,
      `/jsonapi/vote/like?filter[user_id.id]=${user.id}`,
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

  test('has the same streams, members, likes and numbers of them', async () => {
    await allUnchanged()
  })

  test('has the same shared things to a guest of another space', async () => {
    const { first, other } = readers
    const likes = async (reader) => (await reader.ask('/opensocial/guests')).json.likes
    const [theirs, ours] = [await likes(other), await likes(first)]
    assert.deepEqual(theirs[things.liked.id], { count: 13, mine: false })
    assert.deepEqual(ours[things.liked.id], { count: 15, mine: true })
    for (const { id } of [made.topic, made.post, made.comment]) {
      assert.ok(ours[id].mine)
      assert.equal(theirs[id], undefined)
    }
  })

  test('is told that there is nothing to like or to join', async () => {
    const { other } = readers
    for (const { id, type } of [made.topic, made.post, made.comment, made.membersPost]) {
      const answer = await other.press('like', { id, type }, true)
      const never = await other.press('like', { id: randomUUID(), type }, true)
      assert.equal(answer.status, 404, type)
      assert.equal(answer.text, never.text, type)
    }
  })

  test('is told by the router that there is no such page', async () => {
    const pages = [
      `/node/${made.topic.attributes.drupal_internal__nid}`,
      `/node/${made.event.attributes.drupal_internal__nid}`,
      `/user/${readers.first.user.uid}`,
      `/user/${readers.first.user.uid}/topics`,
      `/post/${made.post.attributes.drupal_internal__id}`,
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
      '/group/1/stream',
      '/group/1/members',
      '/node/3',
      '/user/2/topics',
      '/notifications',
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
        `/user/${uid}/groups`,
        `/post/${made.post.attributes.drupal_internal__id}`,
        `/post/${made.groupPost.attributes.drupal_internal__id}`,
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
    ...LISTS,
    ...PAGES,
  ]

  test('does not go from the space to others, whoever asks first', async () => {
    const { first, second } = readers
    for (const path of PATHS) {
      // The space asks first here, twice, so there is something to keep.
      const own = await first.ask(path)
      // The second is not in the group, so not all of its pages are for them.
      if (!path.startsWith('/group/')) assert.equal((await second.ask(path)).status, own.status)
      await forOutsiders(async (reader) => clean(await reader.ask(path), `${reader.name}: ${path}`))
    }
    await allUnchanged('after the space')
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

describe('likes', () => {
  /** The number Drupal's own page of a topic has. */
  const onPage = async (reader) =>
    Number(wordsOf(await reader.ask('/node/8')).match(/(\d+) likes?/)[1])
  const count = async (reader) =>
    (await reader.ask('/opensocial/guests')).json.likes[things.liked.id]

  test('are counted for the space alone, whoever asks first', async () => {
    const { benflorez, first, other, second, visitor } = readers
    assert.equal(await onPage(first), 15)
    for (const reader of [benflorez, visitor, other]) assert.equal(await onPage(reader), 13)
    const answer = sayOf(await second.press('like', things.liked, false))
    assert.deepEqual(answer, { count: 14, mine: false })
    for (const reader of [benflorez, visitor, other]) assert.equal(await onPage(reader), 13)
    assert.equal(await onPage(second), 14)
    assert.deepEqual(await count(first), { count: 14, mine: true })
    assert.deepEqual(sayOf(await second.press('like', things.liked, true)), {
      count: 15,
      mine: true,
    })
    assert.equal(await onPage(first), 15)
    await allUnchanged('after a like')
  })

  test('are one for each guest, however often they press', async () => {
    const { first } = readers
    const answers = await Promise.all([1, 2, 3].map(() => first.press('like', things.liked, true)))
    for (const answer of answers) assert.deepEqual(sayOf(answer), { count: 15, mine: true })
  })
})

describe('the members of a group', () => {
  const members = async (reader) => idsOf(await reader.ask(MEMBERS)).length
  const onPage = async (reader) =>
    Number(wordsOf(await reader.ask('/group/1/about')).match(/(\d+) members?/)[1])

  test('are the space’s for the space, and everyone’s for the rest', async () => {
    const { benflorez, chrishall, first, other, second } = readers
    assert.ok((await first.ask(MEMBERS)).text.includes(first.uuid))
    assert.ok(!(await first.ask(MEMBERS)).text.includes(other.uuid))
    assert.ok((await other.ask(MEMBERS)).text.includes(other.uuid))
    for (const reader of [first, second, other]) assert.equal(await onPage(reader), 7, reader.name)
    for (const reader of [benflorez, chrishall]) assert.equal(await onPage(reader), 6, reader.name)
  })

  test('are the same for others when one more joins and leaves', async () => {
    const { benflorez, first, second } = readers
    const { group } = things
    // Everybody asks before and after, so each has what Drupal kept.
    await allUnchanged('before a guest joins')
    assert.equal(await members(second), 0)
    ok(await second.press('member', group, true))
    assert.equal(await onPage(second), 8)
    assert.equal(await onPage(first), 8)
    assert.equal(await onPage(benflorez), 6)
    await allUnchanged('after a guest joined')

    // What a member reads and writes here, and nobody else.
    const path = `/jsonapi/post/post/${made.membersPost.id}`
    ok(await second.ask(path))
    assert.equal(await members(second), 8)
    assert.equal((await second.ask('/group/1/members')).status, 200)
    const mine = ok(await second.create(...post(`Second ${WORD}`, group, '3')))
    ok(await first.ask(`/jsonapi/post/post/${mine.id}`))

    ok(await second.press('member', group, false))
    assert.equal((await second.ask(path)).status, 403)
    assert.equal((await second.ask(`/jsonapi/post/post/${mine.id}`)).status, 403)
    assert.equal(await members(second), 0)
    assert.equal((await second.ask('/group/1/members')).status, 302)
    assert.ok(!(await second.ask('/jsonapi/post/post')).text.includes(made.membersPost.id))
    assert.equal((await second.create(...post('Hello', group))).status, 422)
    assert.equal(await onPage(first), 7)
    await allUnchanged('after a guest left')
  })

  test('is no way into a group that asks', async () => {
    const { first } = readers
    const board = (await first.ask(GROUPS)).json.data[4]
    assert.equal((await first.press('member', board, true)).status, 403)
    assert.equal((await first.create(...post('Hello', board))).status, 422)
  })
})

describe('Drupal’s own streams', { skip: !CRON && 'DRUPAL_CRON runs no cron' }, () => {
  test('have a guest’s posts for the space, and for nobody else', async () => {
    const { first, second } = readers
    const uid = first.user.uid
    // Twice, so that the first of the space makes what Drupal keeps.
    for (const reader of [first, second, first]) {
      const home = wordsOf(await reader.ask('/'))
      assert.ok(home.includes(`A ${WORD} post`), reader.name)
      assert.ok(wordsOf(await reader.ask(`/user/${uid}/stream`)).includes(`A ${WORD} post`))
    }
    assert.ok(wordsOf(await first.ask('/group/1/stream')).includes(`A ${WORD} group post`))
    await allUnchanged('after the cron')
    ok(await second.create(...post(`Late ${WORD}`)))
    // Here the others ask first, once Drupal has made the new line.
    cron()
    await allUnchanged('after another cron')
    assert.ok(wordsOf(await first.ask('/')).includes(`Late ${WORD}`))
    await allUnchanged('and after the space')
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
        '/group/1/members',
        MEMBERS,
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
  for (const reader of [first, second, other].filter(Boolean)) {
    const { likes = {} } = (await reader.ask('/opensocial/guests')).json
    for (const thing of Object.values({ ...things, ...made }))
      if (likes[thing.id]?.mine) await reader.press('like', thing, false)
    const { json } = await reader.ask(POSTS)
    for (const { id, relationships } of json.data)
      if (relationships.user_id.data.id === reader.uuid)
        await reader.ask(`/jsonapi/post/post/${id}`, { method: 'DELETE' })
    for (const type of ['comment/comment', 'node/topic', 'node/event']) {
      const { json } = await reader.ask(`/jsonapi/${type}?filter[uid.id]=${reader.uuid}`)
      for (const { id } of json?.data || [])
        await reader.ask(`/jsonapi/${type}/${id}`, { method: 'DELETE' })
    }
    if (things.group) await reader.press('member', things.group, false)
  }
})
