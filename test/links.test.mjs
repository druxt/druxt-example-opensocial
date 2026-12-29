import { describe, expect, test } from '@jest/globals'
import { createRequire } from 'node:module'
import { load } from './fixtures/source.mjs'

const { resolveLink } = createRequire(import.meta.url)('druxt')
const { siteLinks } = await load('utils/links.js')

const { clicked, resolve } = siteLinks(resolveLink, {
  baseUrl: 'https://drupal.example.com',
  filesProxy: true,
  frontendUrl: '//www.example.com',
})

describe('where a link goes', () => {
  test.each([
    ['/', { path: '/' }],
    ['/news?page=2', { path: '/news', query: { page: '2' } }],
    ['https://www.example.com/news', { path: '/news' }],
    ['https://drupal.example.com/news', { path: '/news' }],
  ])('%s is a page of this site', (url, to) => {
    expect(resolve(url)).toEqual({ to })
  })

  test.each(['https://example.com', '//example.com', 'HTTPS://example.com/news'])(
    '%s is another site',
    (url) => {
      expect(resolve(url)).toEqual({ href: url })
    }
  )

  test.each(['/sites/default/files/a.pdf', 'mailto:a@example.com'])('%s is neither', (url) => {
    expect(resolve(url)).toEqual({ href: url })
  })
})

describe("a click in Drupal's own HTML", () => {
  /** A click on something inside a link. */
  const click = (href, event = {}, link = {}) => ({
    button: 0,
    target: { closest: () => (href === null ? null : { getAttribute: () => href, ...link }) },
    ...event,
  })

  test('on a page of this site gives the page', () => {
    expect(clicked(click('/news'))).toEqual({ path: '/news' })
    expect(clicked(click('https://www.example.com/news#top'))).toEqual({
      path: '/news',
      hash: '#top',
    })
  })

  test.each([
    ['another site', click('https://example.com')],
    ['a file', click('/sites/default/files/a.pdf')],
    ['a place on the same page', click('#top')],
    ['no link', click(null)],
    ['a link for a new window', click('/news', {}, { target: '_blank' })],
    ['the middle button', click('/news', { button: 1 })],
    ['Ctrl held', click('/news', { ctrlKey: true })],
    ['Cmd held', click('/news', { metaKey: true })],
    ['Shift held', click('/news', { shiftKey: true })],
    ['a click something else took', click('/news', { defaultPrevented: true })],
  ])('on %s is left to the browser', (name, event) => {
    expect(clicked(event)).toBeNull()
  })
})
