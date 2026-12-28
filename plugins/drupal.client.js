// What the browser's own requests to Drupal need, now that a session goes with
// them. The cookie does too, as they go to this site's own origin.
export default ({ $druxt }) => {
  $druxt.axios.interceptors.request.use(async (config) => {
    const { headers, method } = config
    // An answer the browser kept may be from before a sign-in.
    if (/^(get|head)$/i.test(method || 'get')) headers['Cache-Control'] = 'no-cache'
    // Drupal takes a write from a session only with this token, which another
    // site's page can't read.
    else headers['X-CSRF-Token'] = await (await fetch('/session/token')).text()
    return config
  })
}
