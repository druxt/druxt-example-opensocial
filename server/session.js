import { GUEST, READERS, VISITOR } from '../reading-as/readers'
import { addressOf } from './address'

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
 * Who asks. Drupal counts wrong passwords and guests by address, and without
 * this every visitor would have the site's.
 */
const from = (req) => {
  const address = addressOf(req)
  return address ? { 'x-forwarded-for': address } : {}
}

/** Whether a form was sent by a page of this site, as the browser says. */
const isOurs = ({ headers }) => {
  const site = headers['sec-fetch-site']
  if (site) return site === 'same-origin'
  try {
    return new URL(headers.origin).host === (headers['x-forwarded-host'] || headers.host)
  } catch {
    return false
  }
}

/** A path of this site. One slash: an address that starts with two is another site's. */
const local = (path) => `/${String(path || '').replace(/^[/\\\s]+/, '')}`

/** Why nobody joined, for the page to say, by the status Drupal gives. */
const REFUSED = { 404: 'ended', 409: 'full', 429: 'often' }

/**
 * Where to try again, with all that the form had. An invite that has ended would
 * only be refused again. It goes after the `#`, as in the link it came from, and
 * with none the page is told so: pages/join.vue.
 */
const retry = (why, invite, to) => {
  const kept = why === 'ended' ? '' : invite
  const query = new URLSearchParams({
    refused: why,
    ...(to === '/' ? {} : { to }),
    ...(kept ? {} : { own: 1 }),
  })
  return `/join?${query}${kept && `#${encodeURIComponent(kept)}`}`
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
 * - "Join as a guest" posts to `/join`, with the invite if there is one. Drupal
 *   makes the account. Only a site with the guests' module has that button.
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

  /** Asks Drupal for a session: its cookies, or the status it refused with. */
  const start = async (req, path, body) => {
    const answer = await post(`${path}?_format=json`, {
      headers: { 'content-type': 'application/json', ...from(req) },
      body: JSON.stringify(body),
    }).catch(() => ({}))
    if (!answer.ok) return { refused: answer.status || 503 }
    const session = answer.headers.getSetCookie().filter((cookie) => /^S?SESS/.test(cookie))
    const { logout_token: token } = await answer.json()
    return { cookies: [...session.map(own), `${LOGOUT}=${token}; Path=/; HttpOnly`] }
  }

  /** Sends the browser on, with the cookies of who reads now. */
  const send = (req, res, to, ended = [], started = []) => {
    const kept = new Set(started.map((cookie) => cookie.split('=')[0]))
    // Two cookies of one name in an answer would leave it to the browser to pick.
    const cookies = [...ended.filter((cookie) => !kept.has(cookie.split('=')[0])), ...started].map(
      (cookie) => cookie + placed(req)
    )
    if (cookies.length) res.setHeader('Set-Cookie', cookies)
    res.setHeader('Cache-Control', 'no-store')
    res.statusCode = 303
    res.setHeader('Location', to)
    res.end()
  }

  /** Changes who is reading. */
  const change = async (req, res, account, to) => {
    const ended = await signOut(req)
    if (!account) return send(req, res, to, ended)
    const [name, pass] = account
    const { cookies } = await start(req, '/user/login', { name, pass })
    return send(req, res, cookies ? to : '/user/login?refused=1', ended, cookies)
  }

  /** Makes a guest of who asks. Who they were stays until Drupal has said yes. */
  const join = async (req, res) => {
    const form = await formOf(req)
    const invite = form.get('invite') || ''
    const to = local(form.get('to'))
    const { cookies, refused } = isOurs(req)
      ? await start(req, '/opensocial/guests/join', { invite })
      : { refused: 403 }
    if (!cookies) return send(req, res, retry(REFUSED[refused] || 'other', invite, to))
    return send(req, res, to, await signOut(req), cookies)
  }

  return async (req, res, next) => {
    try {
      const url = new URL(`http://site.invalid${req.url}`)
      if (req.method === 'POST' && url.pathname === '/user/login') {
        const form = await formOf(req)
        return await change(req, res, [form.get('name') || '', form.get('pass') || ''], '/')
      }
      if (req.method === 'POST' && url.pathname === '/join') return await join(req, res)
      const id = url.searchParams.get('reader')
      // The bar's button, where there is no JavaScript to send the form.
      if (req.method === 'GET' && id === GUEST) return send(req, res, '/join?own=1')
      if (req.method !== 'GET' || !READERS.some((reader) => reader.id === id)) return next()
      url.searchParams.delete('reader')
      const to = local(url.pathname) + url.search
      // Each account's password in the demo is its name.
      return await change(req, res, id === VISITOR ? null : [id, id], to)
    } catch (error) {
      return next(error)
    }
  }
}
