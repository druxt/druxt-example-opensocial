/** Sends who can't write to where they can log in or join, from a page with a form. */
export default ({ error, redirect, route, store }) => {
  if (store.getters['reader/writes']) return
  // Drupal did not say whether they may, and a login would not help.
  if (store.state.reader.guests === null) return error({ statusCode: 503, message: '' })
  if (store.getters['reader/joins']) redirect('/join', { to: route.path, own: 1 })
  else redirect('/user/login')
}
