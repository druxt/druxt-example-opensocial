import { settled } from '~/plugins/smooth.client'

// A reload keeps its place, which is the browser's to do.
if (process.client)
  window.addEventListener('beforeunload', () => {
    window.history.scrollRestoration = 'auto'
  })

/** Where a page starts when only a list under its bar changes: with the bar at the top. */
const underBar = () => {
  const bar = document.querySelector('.os-stick')
  if (!bar) return 0
  const before = bar.previousElementSibling
  const edge = before
    ? before.getBoundingClientRect().bottom
    : bar.parentElement.getBoundingClientRect().top
  return Math.min(window.scrollY, window.scrollY + edge - parseFloat(getComputedStyle(bar).top))
}

/** Where to be on a page, once it is all there and as long as it will be. */
export default async function (to, from, saved) {
  if (!window.$nuxt) return false
  await settled()
  // After the router has moved, which it does as soon as this is answered.
  setTimeout(() => window.$nuxt.$emit('there'))
  if (saved) return saved
  const place = to.hash && document.getElementById(to.hash.slice(1))
  if (place) {
    const y = parseFloat(getComputedStyle(place).scrollMarginTop) || 0
    return { selector: to.hash, offset: { x: 0, y } }
  }
  if (to === from) return false
  const group = ({ params, path }) => /^\/group\//.test(path) && params.id
  if (to.path === from.path || (group(to) && group(to) === group(from)))
    return { x: 0, y: underBar() }
  return { x: 0, y: 0 }
}
