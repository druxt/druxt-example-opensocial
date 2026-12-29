// Before a page is drawn: who it is for. The session is in the browser's own
// cookie, and every request this render makes to Drupal carries it.
export default async ({ req, res, store }) => {
  // A page is its reader's alone, so nothing between here and them may keep it.
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Vary', 'Cookie')
  const signedIn = /(?:^|;\s*)S?SESS[0-9a-f]+=/.test(req.headers.cookie || '')
  // With no answer the page is a visitor's, and says so when it can't be read.
  await Promise.all(
    ['reader/askGuests', signedIn && 'reader/read']
      .filter(Boolean)
      .map((action) => store.dispatch(action).catch(() => {}))
  )
}
