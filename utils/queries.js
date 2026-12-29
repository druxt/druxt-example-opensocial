// What the site asks Drupal for, by the kind of thing. Each request brings the
// people, groups and pictures that its cards show, and no more.

/** What is asked of the things that come beside a list's own. */
const BESIDE = {
  'user--user': 'display_name,drupal_internal__uid,profile_profiles',
  'profile--profile': 'field_profile_image',
  'group--flexible_group': 'label,drupal_internal__id',
  'file--file': 'uri',
  'taxonomy_term--topic_types': 'name',
}
/** Where a person's picture is, from what they wrote. */
const FACE = 'profile_profiles.field_profile_image'
const POST =
  'created,field_post,field_visibility,user_id,field_recipient_group,field_recipient_user'
const COMMENT = 'created,thread,field_comment_body,uid,entity_id'

const LISTS = {
  'node--topic': {
    fields:
      'title,body,created,drupal_internal__nid,field_content_visibility,field_topic_comments,uid,groups,field_topic_type,field_topic_image',
    include: [`uid.${FACE}`, 'groups', 'field_topic_type', 'field_topic_image'],
    sort: '-created,-drupal_internal__nid',
  },
  'node--event': {
    fields:
      'title,body,created,drupal_internal__nid,field_content_visibility,field_event_comments,field_event_date,field_event_date_end,field_event_location,field_event_address,uid,groups,field_event_image',
    include: [`uid.${FACE}`, 'groups', 'field_event_image'],
    sort: 'field_event_date,drupal_internal__nid',
  },
  'post--post': {
    fields: POST,
    include: [`user_id.${FACE}`, 'field_recipient_group', 'field_recipient_user'],
  },
  'post--photo': {
    fields: `${POST},field_post_image`,
    include: [
      `user_id.${FACE}`,
      'field_recipient_group',
      'field_recipient_user',
      'field_post_image',
    ],
  },
  'comment--comment': { fields: COMMENT, include: [`uid.${FACE}`] },
  'comment--post_comment': { fields: COMMENT, include: [`uid.${FACE}`] },
  'group--flexible_group': {
    fields:
      'label,drupal_internal__id,field_group_description,field_flexible_group_visibility,field_group_allowed_join_method,field_group_image',
    include: ['field_group_image'],
  },
  'group_content--flexible_group-group_membership': {
    fields: 'gid,entity_id',
    include: [`entity_id.${FACE}`],
  },
  'profile--profile': {
    fields: 'uid,field_profile_image,field_profile_self_introduction',
    include: ['uid', 'field_profile_image'],
  },
}

/** What picks the comments on a topic or an event. */
export const commentsOf = ({ attributes }) => ({
  'entity_id.meta.drupal_internal__target_id': attributes.drupal_internal__nid,
})

/**
 * The request for a list.
 *
 * @param {string} type - The kind of thing, as Druxt names it: `node--topic`.
 * @param {object} [filter] - Drupal's own fields, and what each has to be: a value,
 *   or an `operator` and a `value`.
 * @returns {string} The query.
 */
export const queryFor = (type, filter = {}) => {
  const { fields, include, sort } = LISTS[type]
  const query = new URLSearchParams({ include: include.join(','), 'page[limit]': '50' })
  for (const [kind, names] of Object.entries({ ...BESIDE, [type]: fields }))
    query.set(`fields[${kind}]`, names)
  for (const [field, value] of Object.entries(filter))
    if (typeof value === 'object')
      for (const [part, one] of Object.entries(value)) query.set(`filter[${field}][${part}]`, one)
    else query.set(`filter[${field}]`, value)
  if (sort) query.set('sort', sort)
  return query.toString()
}
