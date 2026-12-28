import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, normalize } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const { resolve } = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../..', import.meta.url))

const urlOf = (text) => `data:text/javascript,${encodeURIComponent(text)}`

/** One of the site's own files, with what it imports in place of the names. */
const sourceOf = (path) =>
  readFileSync(join(root, path), 'utf8').replace(/ from '([^']+)'/g, (all, name) => {
    if (name === 'druxt') return ` from '${pathToFileURL(resolve('druxt')).href}'`
    if (!/^[.~]/.test(name)) return all
    const file = name.startsWith('~') ? name.slice(2) : join(dirname(path), name)
    return ` from "${urlOf(sourceOf(`${normalize(file).replace(/\.js$/, '')}.js`))}"`
  })

/**
 * Loads one of the site's own modules. Nuxt compiles these files as modules.
 * Node reads a .js file here as CommonJS, so each is loaded from its text, and
 * Druxt, where one imports it, from the site's own packages.
 *
 * @param {string} path - The file, from the root of the repository.
 * @returns {Promise<object>} What the module exports.
 */
export const load = (path) => import(urlOf(sourceOf(path)))
