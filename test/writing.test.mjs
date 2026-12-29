import { describe, expect, test } from '@jest/globals'

import { load } from './fixtures/source.mjs'

const { commentOf, draftOf, formOf, html, postOf, problemsFrom, problemsIn, reasonOf, resourceOf } =
  await load('utils/writing.js')

describe('why a write failed', () => {
  test.each([
    [
      { errors: [{ detail: 'title: This value should not be null.' }] },
      'This value should not be null.',
    ],
    [{ errors: [{ detail: 'field_a.0.value: Too long.' }] }, 'Too long.'],
    [{ errors: [{}] }, 'Drupal did not allow this. Your session may have ended.'],
    [undefined, 'That did not reach Drupal. Try again.'],
  ])('%j', (answer, reason) => expect(reasonOf(answer)).toBe(reason))
})

test('what Drupal refuses is at the box it is about', () => {
  const error = (pointer, detail) => ({ detail, source: pointer && { pointer } })
  const errors = [
    error('/data/attributes/title', 'title: Leave out links.'),
    error('/data/attributes/title', 'title: Another.'),
    error('/data/attributes/body/value', 'body.0.value: Choose other words.'),
    error('/data/relationships/field_topic_type', 'Pick one.'),
    error('/data/attributes/status', 'No.'),
    error(undefined, 'Wait.'),
  ]
  expect(problemsFrom({ errors })).toEqual({
    title: 'Leave out links.',
    body: 'Choose other words.',
    kind: 'Pick one.',
  })
  expect(problemsFrom()).toEqual({})
})

describe('a body', () => {
  const send = (body, was) => resourceOf('node--topic', { ...formOf('node--topic'), body }, was)
  const written = (value, format = 'basic_html') => ({
    id: 't1',
    attributes: { title: 'A', body: { value, format } },
  })

  test('is words in the box, and paragraphs in Drupal', () => {
    expect(draftOf({ value: '<p>One &amp; two</p>\n<p>Three</p>' })).toBe('One & two\nThree')
    expect(send('One & two\nThree').attributes.body).toEqual({
      value: '<p>One &amp; two</p>\n<p>Three</p>',
      format: 'basic_html',
    })
  })

  test('with more in it than paragraphs keeps it', () => {
    const value = '<p>See <a href="/a">this</a>.</p>'
    expect(draftOf({ value })).toBe(value)
    expect(send(value, written(value, 'full_html')).attributes.body).toEqual({
      value,
      format: 'full_html',
    })
  })
})

test('words typed in a box have no HTML of their own', () => {
  expect(html('One\n\n <img src=x onerror=alert(1)> & \n')).toBe(
    '<p>One</p>\n<p>&lt;img src=x onerror=alert(1)&gt; &amp;</p>'
  )
})

describe('a topic', () => {
  test('that is new', () => {
    const form = { ...formOf('node--topic'), title: ' Hello ', body: 'Words', kind: 'k1' }
    expect(problemsIn('node--topic', form)).toEqual({})
    expect(resourceOf('node--topic', form)).toEqual({
      type: 'node--topic',
      attributes: {
        title: 'Hello',
        field_content_visibility: 'community',
        body: { value: '<p>Words</p>', format: 'basic_html' },
      },
      relationships: {
        field_topic_type: { data: [{ type: 'taxonomy_term--topic_types', id: 'k1' }] },
      },
    })
  })

  test('comes back to its form as it was', () => {
    const was = {
      id: 't1',
      attributes: {
        title: 'Hello',
        field_content_visibility: 'group',
        body: { value: '<p>A</p>' },
      },
      relationships: { field_topic_type: { data: [{ id: 'k1' }] } },
    }
    const form = formOf('node--topic', was)
    expect(form).toEqual({ title: 'Hello', visibility: 'group', body: 'A', kind: 'k1' })
    expect(resourceOf('node--topic', form, was).id).toBe('t1')
  })

  test('needs a title, a kind and a text', () => {
    expect(Object.keys(problemsIn('node--topic', formOf('node--topic')))).toEqual([
      'title',
      'kind',
      'body',
    ])
  })
})

describe('an event', () => {
  const form = {
    ...formOf('node--event'),
    title: 'Fair',
    start: '2027-02-03T10:00',
    end: '2027-02-03T12:00',
    place: ' Hall ',
    body: 'All day.',
  }

  test('has its dates as Drupal keeps them', () => {
    const { attributes, relationships } = resourceOf('node--event', form)
    expect(attributes).toMatchObject({
      field_event_date: '2027-02-03T10:00:00+00:00',
      field_event_date_end: '2027-02-03T12:00:00+00:00',
      field_event_location: 'Hall',
    })
    expect(relationships).toBeUndefined()
    expect(formOf('node--event', { attributes })).toMatchObject({
      start: '2027-02-03T10:00',
      end: '2027-02-03T12:00',
    })
  })

  test('needs a text, a start, and an end after it', () => {
    expect(problemsIn('node--event', form)).toEqual({})
    expect(Object.keys(problemsIn('node--event', formOf('node--event')))).toEqual([
      'title',
      'start',
      'end',
      'body',
    ])
    expect(problemsIn('node--event', { ...form, end: '2027-02-03T09:00' })).toEqual({
      end: 'It ends before it starts.',
    })
  })
})

describe('a comment', () => {
  test('names what it is on', () => {
    const entity = { type: 'node--event', id: 'e1' }
    expect(commentOf('Hi', { entity, field: 'field_event_comments' })).toEqual({
      type: 'comment--comment',
      attributes: {
        entity_type: 'node',
        field_name: 'field_event_comments',
        field_comment_body: { value: '<p>Hi</p>', format: 'basic_html' },
      },
      relationships: { entity_id: { data: entity } },
    })
  })

  test('that changes sends its words alone', () => {
    const comment = { type: 'comment--comment', id: 'c1', attributes: { field_comment_body: null } }
    expect(commentOf('Hi', { comment })).toEqual({
      type: 'comment--comment',
      id: 'c1',
      attributes: { field_comment_body: { value: '<p>Hi</p>', format: 'basic_html' } },
    })
  })
})

describe('a post', () => {
  const attributes = { field_post: 'One\n<b>Two</b>', field_visibility: '2' }

  test('is plain words, for the community', () =>
    expect(postOf(' One\n<b>Two</b> ')).toEqual({ type: 'post--post', attributes }))

  test('can be in a group', () => {
    const group = { type: 'group--flexible_group', id: 'g1', attributes: {} }
    expect(postOf('One\n<b>Two</b>', group)).toEqual({
      type: 'post--post',
      attributes,
      relationships: {
        field_recipient_group: { data: { type: 'group--flexible_group', id: 'g1' } },
      },
    })
  })

  test('has what Drupal refuses at its one box', () => {
    const error = {
      detail: 'Leave out links.',
      source: { pointer: '/data/attributes/field_post/value' },
    }
    expect(problemsFrom({ errors: [error] })).toEqual({ post: 'Leave out links.' })
  })
})
