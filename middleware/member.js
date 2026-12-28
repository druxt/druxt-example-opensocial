/** Sends a visitor to log in, from a page that is only for members. */
export default ({ redirect, store }) => {
  if (!store.state.reader.uuid) redirect('/user/login')
}
