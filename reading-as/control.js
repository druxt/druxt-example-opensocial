import { join } from '~/utils/guests'
import { GUEST, READERS, VISITOR } from './readers'

/** The guest's own place in the list, on a site whose Drupal makes guests. */
const guest = ({ person, space }) =>
  space
    ? { id: GUEST, title: 'Guest', detail: person.name }
    : { id: GUEST, title: 'Join as a guest', detail: 'Write in a space of your own' }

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
  choices: ({ store: { state } }) => [
    ...READERS.map(({ id, name, role }) => ({ id, title: role, detail: name })),
    ...(state.reader.guests ? [guest(state.reader)] : []),
  ],
  current: ({ store: { state } }) => (state.reader.space ? GUEST : state.reader.account || VISITOR),
  choose: (id, { store }) => {
    if (id === GUEST) return store.state.reader.space ? null : join()
    const url = new URL(window.location)
    url.searchParams.set('reader', id)
    window.location.assign(url)
  },
}
