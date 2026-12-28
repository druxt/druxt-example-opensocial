/**
 * What the demo's Drupal answers that the mock does not.
 *
 * - Who is asking. A real Drupal's entry point, `/jsonapi`, names the member a
 *   session belongs to in `meta.links.me`. The recording has a visitor's
 *   answer alone.
 * - The page of what a member writes. A real Drupal gives a new topic or event
 *   its own page at once. The recording has only the pages there were.
 *
 * The recording itself is unchanged. Loaded by
 * `decoupled-drupal-mock serve --extension`: scripts/dev.mjs.
 */

/** What a member can write, and gets a page for. */
const WRITTEN = ['topic', 'event']

/** An answer's body as an object: the engine may hand back either. */
const parsed = (body) => (typeof body === 'string' ? JSON.parse(body) : body)

/** The session in a cookie, if there is one. */
const sessionIn = (cookie = '') => (/(?:^|;\s*)SESS[0-9a-f]+=([^;]+)/.exec(cookie) || [])[1]

/** A header, however its name is written. */
const header = (headers = {}, name) =>
  (Object.entries(headers).find(([key]) => key.toLowerCase() === name) || [])[1]

/** A login's session, and whose it is. */
const remember = ({ state }, { body, headers, status }) => {
  const cookies = [].concat(header(headers, 'set-cookie') || [])
  const session = cookies.map(sessionIn).find(Boolean)
  if (status === 200 && session) state.set(`reader:${session}`, parsed(body).current_user.uid)
}

/** The entry point's answer, with the member who asks. */
const named = ({ drupal, headers, state }, answer) => {
  const uid = state.get(`reader:${sessionIn(header(headers, 'cookie'))}`)
  if (!uid || answer.status !== 200) return answer
  const query = new URLSearchParams({ 'filter[drupal_internal__uid]': uid })
  const { body } = drupal.handle('GET', `/jsonapi/user/user?${query}`, headers)
  // A session that has ended reads as a visitor, who finds nobody.
  const [me] = parsed(body).data || []
  if (!me) return answer
  const document = parsed(answer.body)
  const meta = document.meta || {}
  const links = { ...meta.links, me: { meta: { id: me.id }, href: me.links.self.href } }
  return { ...answer, body: { ...document, meta: { ...meta, links } } }
}

/** The page of a topic or event written since the recording, if the reader may read it. */
const written = ({ drupal, headers, query, url }, answer) => {
  const [, nid] = /^\/node\/(\d+)$/.exec(query.path) || []
  if (!nid || answer.status !== 404) return answer
  const by = new URLSearchParams({ 'filter[drupal_internal__nid]': nid })
  for (const bundle of WRITTEN) {
    const { body } = drupal.handle('GET', `/jsonapi/node/${bundle}?${by}`, headers)
    const [node] = parsed(body).data || []
    if (!node) continue
    const page = `${url.origin}/node/${nid}`
    return {
      status: 200,
      headers: { ...answer.headers },
      body: {
        resolved: page,
        isExternal: false,
        isHomePath: false,
        entity: { canonical: page, type: 'node', bundle, id: nid, uuid: node.id },
        label: node.attributes.title,
        jsonapi: {
          individual: `${url.origin}/jsonapi/node/${bundle}/${node.id}`,
          resourceName: `node--${bundle}`,
          basePath: '/jsonapi',
          entryPoint: `${url.origin}/jsonapi`,
        },
      },
    }
  }
  return answer
}

const CHANGES = {
  'GET /jsonapi': named,
  'GET /router/translate-path': written,
}

export default {
  name: 'opensocial',

  answer: (request, next) => {
    const answer = next()
    if (request.method === 'POST' && request.path === '/user/login') remember(request, answer)
    const change = CHANGES[`${request.method} ${request.path}`]
    return change ? change(request, answer) : answer
  },
}
