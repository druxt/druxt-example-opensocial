// Starts the recorded Open Social, then Nuxt: Druxt reads Drupal's schemas as
// it starts. A loading page answers on the site's port until Nuxt has something
// to show. With DRUXT_BASE_URL set, the site reads that Drupal and no recording
// starts.
import { fileURLToPath } from 'node:url'

import { start } from '@druxt/example-tools/start'

// The recording: Open Social's demo community, as each of its members reads it.
// The extension gives its sessions what a real Drupal's have.
await start({
  preset: 'opensocial',
  extension: fileURLToPath(new URL('../mock/extension.mjs', import.meta.url)),
})
