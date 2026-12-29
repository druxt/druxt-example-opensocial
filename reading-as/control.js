import { MANAGER, READERS, VISITOR } from './readers'

/**
 * The choice of reader, as the example tools draw it: in a row in a wide bar,
 * and in a menu in a narrower one. A choice asks this site for the same page
 * with `?reader=`, and server/session.js signs in to Drupal as that person. The
 * whole page loads again, so nothing one reader was sent is left for the next.
 */
export default {
  title: 'Reading as',
  heading: 'Same page, read by',
  name: 'reader',
  // A wide bar shows the title alone, and a menu the detail under it.
  choices: READERS.map(({ id, role, title }) =>
    id === MANAGER ? { id, title: role, detail: title } : { id, title, detail: role }
  ),
  current: ({ store }) => store.state.reader.account || VISITOR,
  choose: (id) => {
    const url = new URL(window.location)
    url.searchParams.set('reader', id)
    window.location.assign(url)
  },
}
