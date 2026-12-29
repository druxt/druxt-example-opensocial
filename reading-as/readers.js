/**
 * The people the site can be read as. A visitor has not signed in. The others
 * are accounts in Open Social's demo: `id` is the name each signs in with, and
 * `role` says why Drupal gives them what it does.
 */
export const VISITOR = 'visitor'

/** Someone who joined, on a site whose Drupal makes guests. They are not one of these. */
export const GUEST = 'guest'

export const READERS = [
  { id: VISITOR, role: 'Visitor', name: 'Not signed in' },
  { id: 'chrishall', role: 'Member', name: 'Chris Hall' },
  { id: 'susanwilliams', role: 'Board member', name: 'Susan Williams' },
  { id: 'benflorez', role: 'Site manager', name: 'Ben Flórez' },
]
