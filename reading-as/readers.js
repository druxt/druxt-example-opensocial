/**
 * The people the site can be read as. A visitor has not signed in. The others
 * are accounts in Open Social's demo: `id` is the name each signs in with, and
 * `role` says why Drupal gives them what it does.
 */
export const VISITOR = 'visitor'

export const READERS = [
  { id: VISITOR, title: 'A visitor' },
  { id: 'chrishall', title: 'Chris Hall', role: 'Member' },
  { id: 'susanwilliams', title: 'Susan Williams', role: 'On the board committee' },
  { id: 'benflorez', title: 'Ben Flórez', role: 'Site manager' },
]

/** Who may read everything, in a group or not, so the bar names them by their role. */
export const MANAGER = 'benflorez'
