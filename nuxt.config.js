import { readFileSync } from 'fs'
import { resolve } from 'path'
import { backend } from './server/backend'

// The Druxt logo, for the screen Nuxt shows while it builds.
const logo = readFileSync(resolve(__dirname, 'static/druxt.svg'))

// druxt-router's catch-all route renders every path that Drupal resolves: a
// topic, an event, and the lists that are views. It draws each through its
// wrapper in components/druxt/. pages/ has the paths Drupal's router leaves out.
export default {
  telemetry: false,
  head: {
    htmlAttrs: { lang: 'en' },
    titleTemplate: (title) => (title ? `${title} | Open Social` : 'Open Social'),
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    ],
  },
  // Bulma, which has its colours and shapes in CSS variables. site.css sets
  // those, and adds what Bulma has no part for.
  css: [
    '@fontsource/figtree/latin-400.css',
    '@fontsource/figtree/latin-500.css',
    '@fontsource/figtree/latin-600.css',
    '@fontsource/figtree/latin-700.css',
    '@fontsource-variable/bricolage-grotesque/opsz.css',
    'bulma/css/versions/bulma-no-dark-mode.min.css',
    '~/assets/css/site.css',
  ],
  // plugins/smooth.client.js moves from page to page instead.
  features: { transitions: false },
  plugins: [
    '~/plugins/links.js',
    '~/plugins/lists.js',
    '~/plugins/reader.server.js',
    '~/plugins/reader.client.js',
    '~/plugins/drupal.client.js',
    '~/plugins/writing.js',
    '~/plugins/smooth.client.js',
    '~/plugins/ahead.client.js',
    '~/plugins/stale.client.js',
  ],
  // Signs in to Drupal and out again.
  serverMiddleware: ['~/server/index.js'],
  build: {
    // Nuxt's loading screen, with the Druxt logo and its colours.
    loadingScreen: {
      image: `data:image/svg+xml;base64,${logo.toString('base64')}`,
      colors: { client: '#108775', modern: '#108775', server: '#3498DB' },
    },
  },
  // druxt-site brings Druxt's router, entities, menus, views and blocks.
  modules: ['druxt-site', '@druxt/example-tools'],
  // What every Druxt example has around it: the bar, the notes, the
  // code of each part and "Try it". Set it to false for the site alone.
  // guide.json has the steps to try, and DEMO.md has the same ones.
  druxtExample: {
    name: 'Open Social',
    source: 'https://github.com/druxt/druxt-example-opensocial',
    branch: '1.0.x',
    stackblitz: 'https://stackblitz.com/github/druxt/druxt-example-opensocial/tree/1.0.x',
    steps: '~/guide.json',
    // The bar's own control here: who the site is read as.
    control: '~/reading-as/control.js',
  },
  druxt: {
    baseUrl: backend,
    // JSON:API and the Decoupled Router through this site's own origin, so a
    // member's cookie goes with each request, and the same setup works in
    // StackBlitz, where the preview can't reach another port. Druxt Site
    // proxies Drupal's files the same way.
    proxy: { api: true },
  },
  // Where Drupal gives the token that goes with a write, says who is in a guest's
  // space, and takes a guest's likes and joins. The brackets match that one
  // address and none under it: the rest that the guests' module has is for this
  // server.
  proxy: {
    '/session/token': backend,
    '/opensocial/guest[s]': backend,
    '/opensocial/guests/like': backend,
    '/opensocial/guests/member': backend,
  },
}
