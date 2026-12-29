// Dates as the pages say them, in the time Drupal gives them in, so the server
// and a browser anywhere say the same.

const say = (value, options) =>
  new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options })
const long = { day: 'numeric', month: 'long', year: 'numeric' }
const timeOf = (value) => new Date(value).toISOString().slice(11, 16)

/** A day, as in "28 December 2026". */
export const dayOf = (value) => say(value, long)

/** An event's dates and times. */
export const eventDates = ({ attributes }) => {
  const { field_event_date: from, field_event_date_end: to } = attributes
  // An event that ends before it starts has only a start worth saying.
  const ends = new Date(to) > new Date(from)
  const over = ends && dayOf(from) !== dayOf(to)
  const month = say(from, { month: 'long', year: 'numeric' })
  const day = say(from, { day: 'numeric' })
  const first = month === say(to || from, { month: 'long', year: 'numeric' }) ? day : dayOf(from)
  const weekday = (value) => `${say(value, { weekday: 'long' })} ${dayOf(value)}`
  return {
    day,
    month,
    long: weekday(from),
    until: over ? weekday(to) : '',
    hours: ends ? `${timeOf(from)} to ${timeOf(to)}` : timeOf(from),
    short: over ? `${first} to ${dayOf(to)}` : dayOf(from),
  }
}
