// What the tests ask Drupal with: one client for each reader.

export const DRUPAL = (process.env.DRUPAL_URL || 'http://127.0.0.1:8888').replace(/\/+$/, '')
const JSONAPI = 'application/vnd.api+json'

/** An address of the documentation's own, so that no test uses up another's guests. */
export const anAddress = () =>
  `2001:db8:${[0, 0].map(() => Math.floor(Math.random() * 65536).toString(16)).join(':')}::1`

/** One reader, with their session if they have one. */
export class Reader {
  constructor(name, answer = {}, cookie = '') {
    Object.assign(this, { name, cookie, token: answer.csrf_token, user: answer.current_user })
  }

  /** Sends a request, and gives the status, the text and what the text says as JSON. */
  async ask(path, { method = 'GET', body, headers = {} } = {}) {
    const answer = await fetch(DRUPAL + path, {
      method,
      redirect: 'manual',
      headers: {
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...(method === 'GET' ? {} : { 'x-csrf-token': this.token, 'content-type': JSONAPI }),
        ...headers,
      },
      body: body && JSON.stringify(body),
    })
    const text = await answer.text()
    let json
    try {
      json = JSON.parse(text)
    } catch {
      json = null
    }
    return { json, status: answer.status, text, headers: answer.headers }
  }

  create(type, attributes, relationships) {
    return this.ask(`/jsonapi/${type.replace('--', '/')}`, {
      method: 'POST',
      body: { data: { type, attributes, relationships } },
    })
  }

  /** Presses a button of the site's that JSON:API has nothing for. */
  press(what, { id, type }, state) {
    return this.ask(`/opensocial/guests/${what}?_format=json`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: { type, id, [what === 'like' ? 'liked' : 'member']: state },
    })
  }
}

const sessionOf = (answer) =>
  answer.headers
    .getSetCookie()
    .filter((cookie) => /^S?SESS/.test(cookie))
    .map((cookie) => cookie.split(';')[0])
    .join('; ')

/** One of the demo's people. Their name is their password. */
export const signIn = async (name) => {
  const answer = await fetch(`${DRUPAL}/user/login?_format=json`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': anAddress() },
    body: JSON.stringify({ name, pass: name }),
  })
  if (!answer.ok) throw new Error(`${name} did not sign in: ${await answer.text()}`)
  return new Reader(name, await answer.json(), sessionOf(answer))
}

/** Asks to join, and gives the answer as it is. */
export const askToJoin = (invite, address = anAddress(), headers = {}) =>
  fetch(`${DRUPAL}/opensocial/guests/join?_format=json`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': address, ...headers },
    body: JSON.stringify(invite ? { invite } : {}),
  })

/** A new guest, in a space of their own or the one an invite leads to. */
export const join = async (invite) => {
  const answer = await askToJoin(invite)
  if (!answer.ok) throw new Error(`Nobody joined: ${answer.status} ${await answer.text()}`)
  const json = await answer.json()
  const guest = new Reader(json.current_user.name, json, sessionOf(answer))
  const { json: entry } = await guest.ask('/jsonapi')
  guest.uuid = entry.meta.links.me.meta.id
  guest.invite = (await guest.ask('/opensocial/guests')).json.invite
  return guest
}

export const text = (value) => ({ value: `<p>${value}</p>`, format: 'basic_html' })

/** What a topic needs. */
export const topic = async (reader, title, words, visibility = 'public') => {
  const { json } = await reader.ask('/jsonapi/taxonomy_term/topic_types')
  return [
    'node--topic',
    { title, body: text(words), field_content_visibility: visibility },
    { field_topic_type: { data: [{ type: 'taxonomy_term--topic_types', id: json.data[0].id }] } },
  ]
}

/** What an event needs. */
export const event = (title, words) => [
  'node--event',
  {
    title,
    body: text(words),
    field_content_visibility: 'public',
    field_event_date: '2027-02-03T10:00:00+00:00',
    field_event_date_end: '2027-02-03T12:00:00+00:00',
    field_event_location: 'School hall',
  },
]

/** What a comment on a topic needs. */
export const comment = (on, words) => [
  'comment--comment',
  { entity_type: 'node', field_name: 'field_topic_comments', field_comment_body: text(words) },
  { entity_id: { data: { type: on.type, id: on.id } } },
]

/** What a post needs, in the home stream or a group's. */
export const post = (words, group, visibility = '2') => [
  'post--post',
  { field_post: words, field_visibility: visibility },
  group && { field_recipient_group: { data: { type: group.type, id: group.id } } },
]

/** The words of a page, without what is another every time: how long ago it was. */
export const wordsOf = ({ text }) =>
  text
    .replace(/<(script|style|head|svg)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(\d+ (second|minute|hour|day|week|month|year)s? )+ago/g, 'ago')
