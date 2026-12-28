// Where a link goes, for the links in the HTML Drupal sends. Druxt decides, by the same rules as its own
// menus and link fields. plugins/links.js makes one of these for each visit.

/**
 * The site's rules for links.
 *
 * @param {Function} resolveLink - Druxt's own.
 * @param {object} [context] - What it takes: Drupal's address, this site's, and
 *   whether Drupal's files come through this site.
 * @returns {{ resolve: Function, clicked: Function }} The rules.
 */
export const siteLinks = (resolveLink, context = {}) => {
  /** `to` for a page of this site, or `href` for any other address. */
  const resolve = (url) => resolveLink(url, context)

  /**
   * The page a click in Drupal's own HTML asks for, when it asks for one
   * plainly: not with a key held to open it elsewhere.
   *
   * @param {MouseEvent} event - The click.
   * @returns {object|null} The page, as the router takes it.
   */
  const clicked = (event) => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey)
      return null
    const link = event.target.closest && event.target.closest('a[href]')
    if (!link || link.target) return null
    const { to } = resolve(link.getAttribute('href'))
    // A place on the same page is the browser's own to go to.
    return (to || {}).path ? to : null
  }

  return { resolve, clicked }
}
