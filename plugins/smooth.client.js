// Moves from one page to the next: the browser keeps the old page in view until
// Druxt has drawn the new one, then changes one into the other. A card's picture
// and title grow into the page's, and back again.

/** The most to wait for a page, in ms, before it is shown as it is. */
const MOST = 1500
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Waits until nothing on the page is still being fetched. */
export const settled = async () => {
  const until = Date.now() + MOST
  do await pause(10)
  while (window.$nuxt.isFetching && Date.now() < until)
}

/** The card of a page, if it can be seen. */
const cardOf = (path) => {
  const link = [...document.querySelectorAll('.card .title a')].find(
    (one) => one.getAttribute('href') === path
  )
  const card = link && link.closest('.card')
  const { bottom = 0, top = 0 } = card ? card.getBoundingClientRect() : {}
  return bottom > 0 && top < window.innerHeight ? card : null
}
/** The top of the page, or of what is open over it. */
const topOf = () => [...document.querySelectorAll('.os-top')].pop()

/** Names a picture and a title, so the browser knows them again in the next page. */
const mark = (element, on) => {
  if (!element) return
  for (const [name, part] of [
    ['picture', '.os-pic'],
    ['title', '.title'],
  ]) {
    const found = element.querySelector(part)
    if (found) found.style.viewTransitionName = on ? `os-${name}` : ''
  }
}

export default ({ app: { router } }, inject) => {
  /**
   * Makes a change to the page, and shows it as a move.
   *
   * @param {Function} change - Makes it.
   * @param {object} paths - The page it goes `to`, or comes back `from`.
   */
  const smooth = async (change, { from, to }) => {
    const all = async () => {
      await change()
      await settled()
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return all()

    if (!document.startViewTransition) {
      const fade = (opacity) =>
        document.querySelector('main').animate({ opacity }, { duration: 120, fill: 'forwards' })
      const out = fade([1, 0])
      await out.finished
      await all()
      out.cancel()
      return fade([0, 1]).finished.then((animation) => animation.cancel())
    }

    const card = cardOf(to)
    const first = card || topOf()
    let second
    mark(first, true)
    const move = document.startViewTransition(async () => {
      await all()
      mark(first, false)
      second = card ? topOf() : cardOf(from)
      mark(second, true)
    })
    // One that is overtaken by the next is no fault.
    move.ready.catch(() => {})
    await move.finished.catch(() => {})
    mark(second, false)
  }
  inject('smooth', smooth)

  router.beforeResolve((to, from, next) => {
    // app/router.scrollBehavior.js says when the page is there, and in its place.
    const there = () =>
      Promise.race([new Promise((resolve) => window.$nuxt.$once('there', resolve)), pause(MOST)])
    // Not the first page, which is there already.
    if (!window.$nuxt || !from.matched.length) return next()
    smooth(
      () => {
        next()
        return there()
      },
      { from: from.path, to: to.path }
    )
  })
}
