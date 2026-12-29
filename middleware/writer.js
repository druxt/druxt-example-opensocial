/** Sends who can't write to where they can log in or join, from a page with a form. */
export default ({ redirect, route, store }) => {
  if (store.getters['reader/writes']) return
  if (store.getters['reader/joins']) redirect('/join', { to: route.path })
  else redirect('/user/login')
}
