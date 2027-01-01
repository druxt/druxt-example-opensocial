// How Open Social keeps things in Drupal, read into what the pages show. No
// Druxt, no Vue and no request in here.

/** A related thing, or things, of a resource, from what came with it. */
export const related = (resource, field) => {
  const { data } = ((resource || {}).relationships || {})[field] || {}
  const find = (one) =>
    one && (resource.included || []).find(({ id, type }) => id === one.id && type === one.type)
  return Array.isArray(data) ? data.map(find).filter(Boolean) : find(data) || null
}

/** A resource with no links, which the pages have no use for and a page's data would carry. */
const lean = ({ attributes, id, relationships = {}, type }) => ({
  type,
  id,
  attributes,
  relationships: Object.fromEntries(
    Object.entries(relationships).map(([name, { data }]) => [name, { data }])
  ),
})

/** A resource with only the parts of an answer it leads to, and not the rest of the list's. */
const withIncluded = (resource, included = []) => {
  const found = new Map()
  const follow = ({ relationships = {} }) => {
    for (const { data } of Object.values(relationships))
      for (const one of [].concat(data || [])) {
        if (found.has(one.id)) continue
        const next = included.find(({ id, type }) => id === one.id && type === one.type)
        if (!next) continue
        found.set(next.id, next)
        follow(next)
      }
  }
  follow(resource)
  return { ...lean(resource), included: [...found.values()].map(lean) }
}

/** Every resource of a list, each with what it needs to be drawn by itself. */
export const each = ({ data, included } = {}) =>
  (data || []).map((resource) => withIncluded(resource, included))

/** The address of a picture, on this site's own origin. */
export const pictureOf = (file) => (((file || {}).attributes || {}).uri || {}).url || ''

/** A member, as the pages show one. Drupal gives a visitor the name alone. */
export const person = (user, included) => {
  if (!user) return null
  const { display_name: name, drupal_internal__uid: uid } = user.attributes
  const profile = firstOf({ ...user, included }, 'profile_profiles')
  const face = related({ ...profile, included }, 'field_profile_image')
  return {
    uuid: user.id,
    name,
    to: uid ? `/user/${uid}` : null,
    face: pictureOf(face),
  }
}

/** Who wrote something. A post keeps its author in a field of its own name. */
export const authorOf = (resource) =>
  person(related(resource, 'uid') || related(resource, 'user_id'), resource.included)

/** Whether a group lets anybody join with one press, and not by asking or by invitation. */
export const isOpen = ({ attributes }) =>
  String([].concat(attributes.field_group_allowed_join_method || [])) === 'direct'

/** The group something is in, when the reader may know of it. */
export const groupOf = (resource) => {
  const group = firstOf(resource, 'groups') || firstOf(resource, 'field_recipient_group')
  return group
    ? {
        name: group.attributes.label,
        to: `/group/${group.attributes.drupal_internal__id}`,
        uuid: group.id,
        face: pictureOf(related({ ...group, included: resource.included }, 'field_group_image')),
      }
    : null
}

/** The UUID of each group something is in, whether or not it can be read. */
export const groupIds = ({ relationships }) =>
  ['groups', 'field_recipient_group', 'gid'].flatMap((field) =>
    [].concat((relationships[field] || {}).data || []).map(({ id }) => id)
  )

/** Whether something is a member's own. A post has its author in a field of its own name. */
export const isOwn = (resource, uuid) => {
  const { uid, user_id: poster } = (resource || {}).relationships || {}
  return !!uuid && ((uid || poster || {}).data || {}).id === uuid
}

/** A post's audience is a number. 0 is a group's or a member's page, which the community reads. */
const POST_VISIBILITY = ['community', 'public', 'community', 'group']

/** Who can read something: `public`, `community` or `group`. */
export const visibilityOf = ({ attributes }) => {
  const {
    field_content_visibility: content,
    field_flexible_group_visibility: group,
    field_visibility: post,
  } = attributes
  if (content || group) return content || group
  return POST_VISIBILITY[post] || 'community'
}

/** An HTML text as plain words, with a line for each paragraph. */
export const plain = (html = '') =>
  String(html || '')
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&rsquo;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t\r]*\n\s*/g, '\n')
    .trim()

/** A text field's plain words. */
export const words = (field) => plain((field || {}).processed || (field || {}).value)

/** The first of what a field leads to, whether Drupal has it as one or as a list. */
export const firstOf = (resource, field) => [].concat(related(resource, field) || [])[0] || null

/** A member's own words about themselves. Some of the demo's have tags Drupal keeps as words. */
export const introOf = (profile) =>
  plain(words(((profile || {}).attributes || {}).field_profile_self_introduction))

/** The members in a list of profiles, by name, each with their picture and words. */
export const membersIn = (profiles) =>
  profiles
    .filter((profile) => related(profile, 'uid'))
    .map((profile) => ({
      ...person(related(profile, 'uid'), []),
      face: pictureOf(related(profile, 'field_profile_image')),
      intro: introOf(profile),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))

/** A group, as the pages show one in a row. */
export const groupAs = (group) => ({
  uuid: group.id,
  name: group.attributes.label,
  to: `/group/${group.attributes.drupal_internal__id}`,
  face: pictureOf(related(group, 'field_group_image')),
})

/** The members or groups with these letters in their name. */
export const named = (all, letters) =>
  all.filter(({ name }) => name.toLowerCase().includes(letters.toLowerCase()))

/** The first sentences of a text, up to about as many letters. */
export const excerpt = (field, most = 220) => shorten(words(field), most)

/** The same for words already plain. */
export const shorten = (long, most) => {
  const text = long.replace(/\n/g, ' ')
  if (text.length <= most) return text
  const start = text.slice(0, most)
  const stop = Math.max(...['. ', '! ', '? '].map((mark) => start.lastIndexOf(mark)))
  return stop > most / 3 ? start.slice(0, stop + 1) : `${start.slice(0, start.lastIndexOf(' '))}…`
}

/** The page of a topic or an event. */
export const pageOf = ({ attributes }) =>
  (attributes.path || {}).alias || `/node/${attributes.drupal_internal__nid}`

/**
 * Comments in the order they are read: a reply after what it answers. A
 * comment that is new has no `thread` until Drupal gives it one, so it goes last.
 */
export const inThreads = (comments) => {
  const key = ({ attributes }) => (attributes.thread || '').replace(/\/$/, '')
  return [...comments].sort((a, b) => {
    if (!key(a) || !key(b))
      return key(a) ? -1 : key(b) ? 1 : a.attributes.created < b.attributes.created ? -1 : 1
    return key(a) < key(b) ? -1 : 1
  })
}

/** What the comments on one thing are, among many. */
export const commentsOn = (comments, id) =>
  inThreads(comments.filter(({ relationships }) => (relationships.entity_id.data || {}).id === id))
