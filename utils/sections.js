/** The list each kind of page belongs to, by its place in Drupal's main menu. */
const LISTS = {
  'node--topic': '/all-topics',
  'node--event': '/community-events',
}
const PATHS = [
  [/^\/group\//, '/all-groups'],
  [/^\/user\/\d/, '/all-members'],
]

/**
 * The menu's link for the page a reader is on.
 *
 * @param {string} path - The page.
 * @param {object} [router] - What Druxt's router knows of the pages so far.
 * @returns {string} The link's address, or the page's own.
 */
export const sectionOf = (path, { routes = {} } = {}) => {
  const type = ((routes[path] || {}).props || {}).type
  return LISTS[type] || (PATHS.find(([pattern]) => pattern.test(path)) || [])[1] || path
}
