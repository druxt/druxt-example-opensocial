import { READERS, VISITOR } from '../reading-as/readers'

/** Drupal's session cookie: its name has a hash of the site's address after it. */
const SESSION = /^S?SESS[0-9a-f]+$/
/** The token Drupal asks for at a logout. It is given at the login, and no other time. */
const LOGOUT = 'opensocial-logout'
/** More than a name and a password need. */
const MOST = 10000

/** The names of a request's cookies, and what is in each. */
const cookiesOf = ({ headers }) =>
  (headers.cookie || '')
    .split(/;\s*/)
    .filter(Boolean)
    .map((cookie) => [cookie.split('=')[0], cookie.slice(cookie.indexOf('=') + 1)])

/**
 * What every cookie here has after its value. A page in a frame on another
 * site, such as a preview in an online editor, only keeps a cookie that says
 * it may be there, and keeps it apart for that site.
 */
const placed = ({ headers, socket }) => {
  if (headers['sec-fetch-dest'] === 'iframe') return '; SameSite=None; Secure; Partitioned'
  const secure = /^https/.test(headers['x-forwarded-proto'] || '') || (socket || {}).encrypted
  return `; SameSite=Lax${secure ? '; Secure' : ''}`
}

/**
 * Who asks, when a host in front of this site says so. Drupal counts wrong
 * passwords by address, and without this every visitor would have the site's.
 */
const from = ({ headers }) => {
  const address = headers['x-forwarded-for']
  return address ? { 'x-forwarded-for': address } : {}
}

/** Drupal's session cookie, as this site's own. */
const own = (cookie) => {
  const [pair, ...attributes] = cookie.split(/;\s*/)
  const lasts = attributes.filter((attribute) => /^(expires|max-age)=/i.test(attribute))
  return [pair, ...lasts, 'Path=/', 'HttpOnly'].join('; ')
}

/** A form's fields, from a request's body. */
const formOf = async (req) => {
  let body = ''
  for await (const part of req) {
    body += part
    if (body.length > MOST) return new URLSearchParams()
  }
  return new URLSearchParams(body)
}

/**
 * Signs in to Drupal and out again, for the browser that asks.
 *
 * The session is Drupal's own, in Drupal's own cookie, which the browser keeps
 * and no script can read. Nothing here outlives the request it answers, as this
 * server answers every reader at once.
 *
 * - `?reader=` on any page signs in as one of the demo's people, or out.
 * - The login page's form posts a name and a password to `/user/login`.
 *
 * @param {string} backend - Drupal's address.
 * @param {typeof fetch} [ask] - What asks Drupal.
 * @returns {Function} The middleware.
 */
export const createSession = (backend, ask = (...args) => fetch(...args)) => {
  const post = (path, options = {}) =>
    ask(`${backend}${path}`, { method: 'POST', redirect: 'manual', ...options })

  /** Ends the session a request has, in Drupal and in the browser. */
  const signOut = async (req) => {
    const held = cookiesOf(req).filter(([name]) => SESSION.test(name) || name === LOGOUT)
    if (!held.length) return []
    const [, token = ''] = held.find(([name]) => name === LOGOUT) || []
    const cookie = held
      .filter(([name]) => name !== LOGOUT)
      .map((pair) => pair.join('='))
      .join('; ')
    // A session Drupal has already forgotten has nothing to end.
    await post(`/user/logout?${new URLSearchParams({ _format: 'json', token })}`, {
      headers: { cookie },
    }).catch(() => {})
    return held.map(([name]) => `${name}=; Max-Age=0; Path=/; HttpOnly`)
  }

  /** Starts a session, or gives nothing when Drupal refuses the name or the password. */
  const signIn = async (req, name, pass) => {
    const answer = await post('/user/login?_format=json', {
      headers: { 'content-type': 'application/json', ...from(req) },
      body: JSON.stringify({ name, pass }),
    }).catch(() => ({}))
    if (!answer.ok) return null
    const session = answer.headers.getSetCookie().filter((cookie) => /^S?SESS/.test(cookie))
    const { logout_token: token } = await answer.json()
    return [...session.map(own), `${LOGOUT}=${token}; Path=/; HttpOnly`]
  }

  /** Changes who is reading, then sends the browser on. */
  const change = async (req, res, account, to) => {
    const ended = await signOut(req)
    const started = account ? await signIn(req, ...account) : []
    const kept = new Set((started || []).map((cookie) => cookie.split('=')[0]))
    // Two cookies of one name in an answer would leave it to the browser to pick.
    const cookies = [
      ...ended.filter((cookie) => !kept.has(cookie.split('=')[0])),
      ...(started || []),
    ].map((cookie) => cookie + placed(req))
    if (cookies.length) res.setHeader('Set-Cookie', cookies)
    res.setHeader('Cache-Control', 'no-store')
    res.statusCode = 303
    res.setHeader('Location', started ? to : '/user/login?refused=1')
    res.end()
  }

  return async (req, res, next) => {
    try {
      const url = new URL(`http://site.invalid${req.url}`)
      if (req.method === 'POST' && url.pathname === '/user/login') {
        const form = await formOf(req)
        return await change(req, res, [form.get('name') || '', form.get('pass') || ''], '/')
      }
      const id = url.searchParams.get('reader')
      if (req.method !== 'GET' || !READERS.some((reader) => reader.id === id)) return next()
      url.searchParams.delete('reader')
      // One slash: an address that starts with two is another site's.
      const to = url.pathname.replace(/^\/+/, '/') + url.search
      // Each account's password in the demo is its name.
      return await change(req, res, id === VISITOR ? null : [id, id], to)
    } catch (error) {
      return next(error)
    }
  }
}
