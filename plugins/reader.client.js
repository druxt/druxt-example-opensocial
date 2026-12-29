// Somebody may have joined a guest's space since the page loaded, and the next
// page may have what they wrote. Its label needs to know them.
export default ({ app: { router }, store }) =>
  router.afterEach(() => store.dispatch('reader/askPeople').catch(() => {}))
