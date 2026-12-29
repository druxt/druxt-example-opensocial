import { readFileSync } from 'node:fs'

// StackBlitz's Node has no working FSWatcher.ref(). watchpack calls it from 2.8 on, and
// the site then never starts there. package.json holds Nuxt's copy at an older one. Before
// you move it, open the branch in StackBlitz.
test('the file watcher is one that StackBlitz can run', () => {
  const { packages } = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url)))
  const { version } = packages['node_modules/watchpack']
  const [major, minor] = version.split('.').map(Number)
  expect([major, minor < 8]).toEqual([2, true])
})
