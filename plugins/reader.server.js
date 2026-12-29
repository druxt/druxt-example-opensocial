// Before a page is drawn: who it is for. The session is in the browser's own
// cookie, and every request this render makes to Drupal carries it.
export default async ({ req, res, store }) => {
  // A page is its reader's alone, so nothing between here and them may keep it.
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Vary', 'Cookie')
  if (!/(?:^|;\s*)S?SESS[0-9a-f]+=/.test(req.headers.cookie || '')) return
  // With no answer the page is a visitor's, and says so when it can't be read.
  await store.dispatch('reader/read').catch(() => {})
}
