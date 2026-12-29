/** Where the site takes a new guest: server/session.js. */
export const JOIN = '/join'

/** Joins with one press, from a place that has no form of its own. The page loads again. */
export const join = () => {
  const { hash, pathname, search } = window.location
  const form = document.createElement('form')
  form.method = 'post'
  form.action = JOIN
  const to = document.createElement('input')
  to.name = 'to'
  to.value = pathname === JOIN ? '/' : pathname + search + hash
  form.append(to)
  form.hidden = true
  document.body.append(form)
  form.submit()
}

/**
 * The link that brings somebody into a space. The invite is after the `#`, which
 * a browser keeps to itself: it is in no request, no log and no referrer.
 */
export const inviteLink = (invite, origin = '') => `${origin}${JOIN}#${invite}`

/** Why Drupal made no guest. */
export const REFUSED = {
  ended: 'This invite has ended. Every space goes at the daily reset.',
  full: 'This space is full.',
  often: 'Too many guests came from your address. Try again in an hour.',
  other: 'That did not work. Try again.',
}
