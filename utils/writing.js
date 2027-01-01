import { words } from './social'

/** Words someone typed, as the HTML Drupal keeps: a paragraph for each line. */
export const html = (text) =>
  text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
    .map((line) => `<p>${line}</p>`)
    .join('\n')

/**
 * Drupal's own words for why it refused a write, without the field's name in front.
 *
 * @param {object} [answer] - Drupal's answer, or nothing when none came.
 * @returns {string} The reason.
 */
export const reasonOf = (answer) => {
  const [first] = (answer || {}).errors || []
  if ((first || {}).detail) return first.detail.replace(/^[\w.]+: /, '')
  return answer
    ? 'Drupal did not allow this. Your session may have ended.'
    : 'That did not reach Drupal. Try again.'
}

/** The box of a form that each of Drupal's fields is in. */
const BOXES = {
  title: 'title',
  body: 'body',
  field_event_date: 'start',
  field_event_date_end: 'end',
  field_event_location: 'place',
  field_topic_type: 'kind',
  field_post: 'post',
  field_recipient_group: 'post',
}

/**
 * What Drupal says is wrong with each box, by its name. JSON:API's `pointer`
 * says which field an error is about: `/data/attributes/body/value`.
 */
export const problemsFrom = (answer) =>
  Object.fromEntries(
    ((answer || {}).errors || [])
      .map((error) => [
        BOXES[((error.source || {}).pointer || '').split('/')[3]],
        reasonOf({ errors: [error] }),
      ])
      .filter(([box]) => box)
      .reverse()
  )

/** HTML that a plain box can hold and give back as it was: paragraphs, and nothing else. */
const isPlain = (value) => !/<(?!\/?p>|br ?\/?>)[^>]+>/i.test(value || '')

/** A body as a member edits it: its words, or its HTML when there is more to keep. */
export const draftOf = (body) => {
  const { value = '' } = body || {}
  return isPlain(value) ? words({ value }) : value
}

/** What a member typed as Drupal keeps it. */
const bodyOf = (text, was) => {
  const { format = 'basic_html', value = '' } = was || {}
  return { value: isPlain(value) ? html(text) : text, format }
}

/** A date and time box's text as Drupal keeps it. The site says every time as Drupal does. */
const stamp = (value) => `${value}:00+00:00`

/** A date Drupal keeps, as a date and time box takes it. */
export const boxOf = (value) => (value || '').slice(0, 16)

/** An empty form, or a form of what there is. */
export const formOf = (type, { attributes = {}, relationships = {} } = {}) => {
  const form = {
    title: attributes.title || '',
    body: draftOf(attributes.body),
    visibility: attributes.field_content_visibility || 'community',
  }
  if (type === 'node--event')
    return {
      ...form,
      start: boxOf(attributes.field_event_date),
      end: boxOf(attributes.field_event_date_end),
      place: attributes.field_event_location || '',
    }
  const [kind] = [].concat((relationships.field_topic_type || {}).data || [])
  return { ...form, kind: (kind || {}).id || '' }
}

/** What is wrong with a form, by the name of its box. */
export const problemsIn = (type, form) => {
  const problems = {}
  if (!form.title.trim()) problems.title = 'Give it a title.'
  if (type === 'node--topic' && !form.kind) problems.kind = 'Choose a kind.'
  if (type === 'node--event') {
    if (!form.start) problems.start = 'Say when it starts.'
    if (!form.end) problems.end = 'Say when it ends.'
    else if (form.start && form.end < form.start) problems.end = 'It ends before it starts.'
  }
  if (!form.body.trim()) problems.body = 'Write some text.'
  return problems
}

/** A form as the JSON:API resource to send. */
export const resourceOf = (type, form, was) => ({
  type,
  ...(was ? { id: was.id } : {}),
  attributes: {
    title: form.title.trim(),
    field_content_visibility: form.visibility,
    body: bodyOf(form.body, (was || { attributes: {} }).attributes.body),
    ...(type === 'node--event'
      ? {
          field_event_date: stamp(form.start),
          field_event_date_end: stamp(form.end),
          field_event_location: form.place.trim(),
        }
      : {}),
  },
  ...(type === 'node--topic'
    ? {
        relationships: {
          field_topic_type: { data: [{ type: 'taxonomy_term--topic_types', id: form.kind }] },
        },
      }
    : {}),
})

/** Who reads a post, by Open Social's number for the community. */
const COMMUNITY = '2'

/** A post as the JSON:API resource to send: in the home stream, or in a group. */
export const postOf = (text, group) => ({
  type: 'post--post',
  attributes: { field_post: text.trim(), field_visibility: COMMUNITY },
  ...(group
    ? { relationships: { field_recipient_group: { data: { type: group.type, id: group.id } } } }
    : {}),
})

/** A comment as the JSON:API resource to send: a new one, or a change of one. */
export const commentOf = (text, { comment, entity, field }) =>
  comment
    ? {
        type: comment.type,
        id: comment.id,
        attributes: { field_comment_body: bodyOf(text, comment.attributes.field_comment_body) },
      }
    : {
        type: 'comment--comment',
        attributes: {
          entity_type: 'node',
          field_name: field,
          field_comment_body: bodyOf(text),
        },
        relationships: { entity_id: { data: { type: entity.type, id: entity.id } } },
      }
