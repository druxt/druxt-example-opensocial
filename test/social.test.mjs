import { describe, expect, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const social = await load('utils/social.js')
const { dayOf, eventDates } = await load('utils/dates.js')
const { commentsOf, queryFor } = await load('utils/queries.js')
const { sectionOf } = await load('utils/sections.js')

const one = (type, id) => ({ data: { type, id } })

const chris = {
  type: 'user--user',
  id: 'u5',
  attributes: { display_name: 'Chris Hall', drupal_internal__uid: 5 },
  relationships: { profile_profiles: { data: [{ type: 'profile--profile', id: 'p5' }] } },
}
const profile = {
  type: 'profile--profile',
  id: 'p5',
  attributes: { field_profile_self_introduction: { value: '&lt;p&gt;I work here.&lt;/p&gt;' } },
  relationships: { uid: one('user--user', 'u5'), field_profile_image: one('file--file', 'f1') },
}
const picture = { type: 'file--file', id: 'f1', attributes: { uri: { url: '/files/chris.png' } } }
const group = {
  type: 'group--flexible_group',
  id: 'g1',
  attributes: { label: 'Board', drupal_internal__id: 7 },
}
const topic = {
  type: 'node--topic',
  id: 't1',
  links: { self: 'here' },
  attributes: { created: '2026-12-28T10:00:00+00:00', field_content_visibility: 'group' },
  relationships: {
    uid: { ...one('user--user', 'u5'), links: {} },
    groups: { data: [{ type: 'group--flexible_group', id: 'g1' }] },
  },
}
const included = [chris, profile, picture, group, { type: 'user--user', id: 'u9', attributes: {} }]

describe('a list from Drupal', () => {
  test('gives each thing what it leads to, and nothing else', () => {
    const [found] = social.each({ data: [topic], included })
    expect(found.included.map(({ id }) => id).sort()).toEqual(['f1', 'g1', 'p5', 'u5'])
    expect(found.links).toBeUndefined()
    expect(social.authorOf(found)).toEqual({
      uuid: 'u5',
      name: 'Chris Hall',
      to: '/user/5',
      face: '/files/chris.png',
    })
    expect(social.groupOf(found)).toEqual({ name: 'Board', to: '/group/7', uuid: 'g1', face: '' })
    expect(social.groupIds(found)).toEqual(['g1'])
  })

  test('that Drupal left empty is empty', () => {
    expect(social.each()).toEqual([])
    expect(social.each({ data: [] })).toEqual([])
  })

  test('says nothing of what a visitor may not read', () => {
    const [found] = social.each({ data: [topic], included: [] })
    expect(social.authorOf(found)).toBeNull()
    expect(social.groupOf(found)).toBeNull()
    // The group is there, and its name is not.
    expect(social.groupIds(found)).toEqual(['g1'])
  })
})

describe('who can read it', () => {
  test.each([
    [{ field_content_visibility: 'public' }, 'public'],
    [{ field_content_visibility: 'community' }, 'community'],
    [{ field_content_visibility: 'group' }, 'group'],
    [{ field_flexible_group_visibility: 'community' }, 'community'],
    [{ field_visibility: 0 }, 'community'],
    [{ field_visibility: 1 }, 'public'],
    [{ field_visibility: '3' }, 'group'],
    [{}, 'community'],
  ])('%j is %s', (attributes, who) => {
    expect(social.visibilityOf({ attributes })).toBe(who)
  })

  test('and whose it is', () => {
    expect(social.isOwn(topic, 'u5')).toBe(true)
    expect(social.isOwn(topic, 'u2')).toBe(false)
    expect(social.isOwn(topic, '')).toBe(false)
    expect(social.isOwn(null, 'u5')).toBe(false)
    const post = { relationships: { user_id: { data: { id: 'u5' } } } }
    expect(social.isOwn(post, 'u5')).toBe(true)
    expect(social.isOwn(post, 'u2')).toBe(false)
  })
})

describe('words', () => {
  test('are the text of the HTML', () => {
    expect(social.words({ value: '<p>One &amp; two</p>\n<p>Th<b>re</b>e</p>' })).toBe(
      'One & two\nThree'
    )
    expect(social.words(null)).toBe('')
  })

  test('are cut at the end of a sentence, or of a word', () => {
    const field = { value: 'A first sentence here. Then a second one that goes on.' }
    expect(social.excerpt(field, 40)).toBe('A first sentence here.')
    expect(social.excerpt({ value: 'Many words and no stop at all' }, 12)).toBe('Many words…')
    expect(social.excerpt({ value: 'Short.' })).toBe('Short.')
  })

  test('of a member have no tags Drupal kept as words', () => {
    expect(social.introOf(profile)).toBe('I work here.')
    expect(social.introOf()).toBe('')
  })
})

describe("an event's dates", () => {
  const event = (field_event_date, field_event_date_end) => ({
    attributes: { field_event_date, field_event_date_end },
  })

  test('on one day', () => {
    const dates = eventDates(event('2027-01-03T20:00:00+00:00', '2027-01-03T23:59:00+00:00'))
    expect(dates).toEqual({
      month: 'January 2027',
      day: '3',
      long: 'Sunday 3 January 2027',
      until: '',
      hours: '20:00 to 23:59',
      short: '3 January 2027',
    })
  })

  test.each([
    ['2027-01-07T08:00:00+00:00', '2027-01-09T18:00:00+00:00', '7 to 9 January 2027'],
    [
      '2026-12-31T08:00:00+00:00',
      '2027-01-01T18:00:00+00:00',
      '31 December 2026 to 1 January 2027',
    ],
    ['2027-01-07T08:00:00+00:00', undefined, '7 January 2027'],
    ['2027-01-07T08:00:00+00:00', '2027-01-01T08:00:00+00:00', '7 January 2027'],
  ])('from %s to %s', (start, end, short) => {
    expect(eventDates(event(start, end)).short).toBe(short)
  })

  test('and a day by itself', () => {
    expect(dayOf('2026-12-28T23:30:00+00:00')).toBe('28 December 2026')
  })
})

describe('comments', () => {
  const comment = (id, thread, on = 't1', created = '2026-12-28') => ({
    id,
    attributes: { thread, created },
    relationships: { entity_id: one('node--topic', on) },
  })
  const all = [
    comment('new-2', undefined, 't1', '2026-12-30'),
    comment('second', '02/'),
    comment('reply', '01.00/'),
    comment('elsewhere', '01/', 't2'),
    comment('new-1', undefined, 't1', '2026-12-29'),
    comment('first', '01/'),
  ]

  test('have a reply after what it answers, and the new ones last', () => {
    expect(social.commentsOn(all, 't1').map(({ id }) => id)).toEqual([
      'first',
      'reply',
      'second',
      'new-1',
      'new-2',
    ])
  })
})

test('a list asks for its own fields, for its people, and for what it is filtered by', () => {
  const query = new URLSearchParams(queryFor('comment--comment', { 'entity_id.id': 't1' }))
  expect(query.get('fields[comment--comment]')).toContain('field_comment_body')
  expect(query.get('fields[user--user]')).toContain('display_name')
  expect(query.get('include')).toContain('uid')
  expect(query.get('filter[entity_id.id]')).toBe('t1')
  expect(query.get('page[limit]')).toBe('50')
})

test('a list can be asked for by a part of a title', () => {
  const title = { operator: 'CONTAINS', value: 'spring' }
  const query = new URLSearchParams(queryFor('node--event', { title }))
  expect(query.get('filter[title][operator]')).toBe('CONTAINS')
  expect(query.get('filter[title][value]')).toBe('spring')
  expect(query.get('filter[title]')).toBeNull()
})

test('comments are picked by the number of what they are on', () => {
  expect(commentsOf({ attributes: { drupal_internal__nid: 3 } })).toEqual({
    'entity_id.meta.drupal_internal__target_id': 3,
  })
})

describe('names', () => {
  test('of the members in their profiles are in order', () => {
    const [found] = social.membersIn(social.each({ data: [profile], included }))
    expect(found).toMatchObject({ uuid: 'u5', name: 'Chris Hall', to: '/user/5' })
    expect(found).toMatchObject({ face: '/files/chris.png', intro: 'I work here.' })
    // Drupal leaves out an account the reader may not see.
    expect(social.membersIn(social.each({ data: [profile] }))).toEqual([])
  })

  test('are found by any part of them, in small letters or capitals', () => {
    const all = [social.groupAs({ ...group, relationships: {} }), { name: 'Chris Hall' }]
    expect(all[0]).toEqual({ uuid: 'g1', name: 'Board', to: '/group/7', face: '' })
    expect(social.named(all, 'OAR')).toEqual([all[0]])
    expect(social.named(all, 'hall')).toEqual([all[1]])
    expect(social.named(all, 'zzz')).toEqual([])
  })
})

test('the menu marks the list a page belongs to', () => {
  const router = { routes: { '/node/3': { props: { type: 'node--topic' } }, '/': {} } }
  expect(sectionOf('/node/3', router)).toBe('/all-topics')
  expect(sectionOf('/group/1/topics', router)).toBe('/all-groups')
  expect(sectionOf('/user/5')).toBe('/all-members')
  expect(sectionOf('/user/login')).toBe('/user/login')
  expect(sectionOf('/')).toBe('/')
})

test.each([
  ['direct', true],
  [['direct'], true],
  ['added', false],
  [['direct', 'request'], false],
  [undefined, false],
])('a group that is joined by %j', (method, open) =>
  expect(social.isOpen({ attributes: { field_group_allowed_join_method: method } })).toBe(open)
)
