/**
 * Drupal is installed only once its web server turns visitors away. On Lagoon
 * that server sees a new file on the shared volume up to a minute late.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let files
let server
let asked

/** A web server that goes on serving pages for a while. */
const serve = (pages, closed = { 'retry-after': '60' }) =>
  new Promise((resolve) => {
    asked = 0
    server = createServer((request, response) => {
      response.writeHead(...(asked++ < pages ? [200] : [503, closed])).end()
    }).listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`))
  })

const close = (env) =>
  new Promise((resolve) => {
    const run = spawn('bash', ['drupal/.devtools/close-site', files], {
      env: { PATH: process.env.PATH, CLOSE_GRACE: '0', CLOSE_TRIES: '2', ...env },
    })
    let said = ''
    run.stderr.on('data', (data) => (said += data))
    run.on('close', (code) => resolve({ code, said }))
  })

beforeEach(() => {
  files = mkdtempSync(join(tmpdir(), 'close-site-'))
})
afterEach(async () => {
  rmSync(files, { recursive: true })
  if (server) await new Promise((resolve) => server.close(resolve))
  server = null
})

test('waits until the web server turns visitors away', async () => {
  expect(await close({ DRUPAL_WEB: await serve(1) })).toEqual({ code: 0, said: '' })
  expect(asked).toBe(2)
  expect(existsSync(join(files, '.provisioning'))).toBe(true)
})

test('fails when the web server goes on serving', async () => {
  const { code, said } = await close({ DRUPAL_WEB: await serve(99) })
  expect(code).toBe(1)
  expect(said).toMatch('still serves pages')
})

test("does not take Drupal's own 503 for a closed site", async () => {
  expect((await close({ DRUPAL_WEB: await serve(0, {}) })).code).toBe(1)
})

test('asks nobody where there is no web server to ask', async () => {
  expect((await close({})).code).toBe(0)
  expect(existsSync(join(files, '.provisioning'))).toBe(true)
})
