# Agent instructions

A Druxt example site on Nuxt 2: Open Social's demo community, drawn with Bulma.
Its pages render through Druxt's entities, views and menu. A visitor picks who
reads it, and the site signs in to Drupal as that person. It runs against a mock
Drupal, with no Drupal site. Most people meet it on StackBlitz, which installs
the root package and runs `npm run dev` in the visitor's browser.

## Rules

- **The root `package.json` is what a visitor installs.** Never add a lint,
  test or build-time tool to it, as a dependency or a devDependency. Tools go
  in `tools/package.json`, which only contributors and the pipeline install.
  Playwright is in `test/package.json`, for the same reason.
  A change to the root's dependencies or its lock file changes every
  visitor's start, so make one only when the site itself needs it.
- **`npm install && npm run dev` must keep working**, here and on StackBlitz:
  the site on port 3000, the mock on 3005, Nuxt behind the loading page.
  StackBlitz cannot be tested from the pipeline, so say when a change to
  `scripts/` has not been tried there.
- **`DRUXT_BASE_URL` names a real Drupal, and then no mock starts.** Every
  place that reads Drupal's address reads it from there:
  `@druxt/example-tools/start` and `nuxt.config.js`.
- **`example.json` is a contract.** The list of Druxt examples reads it and
  checks this repository against it: the fields, a `dev` script, the smoke
  spec at `test/smoke.spec.mjs`, the StackBlitz link and `DRUXT_BASE_URL` in
  the README. Keep `features` and `drupalOnly` true to what the site shows.
- **A build that passes proves nothing about a page.** An entity with no
  wrapper shows its bare fields, with no error. A new kind of entity needs a
  wrapper, and the smoke spec needs to look for words only that wrapper
  renders. Look at the page in a browser before saying it renders.
- **Drupal decides who reads what.** The site never filters by person and never
  writes down a count. It shows what Drupal returned for the session that asked.
- **One reader's page never reaches another.** The session stays in Drupal's own
  cookie. Keep nothing about a person in a module's variables on the server, turn
  on no server cache for their requests, and keep `Cache-Control: private` on the
  pages. `test/session.test.mjs` and the smoke spec ask as several people at once.
  The development server hides such a fault, so run `npm run test:smoke:built`.
- **`drupal/` is for the live site alone.** `npm run dev` and StackBlitz never
  read it. The mock records the same Open Social, so change both versions
  together. Its `opensocial_demo` module lists what JSON:API may write, and a
  form for anything else needs its type added there.
- **What a guest writes stays in their space.** Only the live Drupal makes guests,
  and the site finds out by asking it: never add a setting for it. Everything that
  keeps spaces apart is in the `opensocial_guests` module. Where Drupal keeps a
  number or a list of its own, as it does for likes and members, the module counts
  again for the space. After a change to `drupal/`, run its tests: `drupal/README.md`.
- **A visitor's address comes from `server/address.js`.** Never pass on
  `X-Forwarded-For` as it came.
- **Show no control Drupal refuses.** The mock answers 405 to a post, a like,
  joining a group and enrolling. A post, a like and joining are there for a guest
  alone, who has `reader.space` in the store.
- **Bulma first.** Use its parts and its variables before writing CSS, and add no
  other UI framework. `assets/css/site.css` has what Bulma has no part for.
- **The screenshots are GPL-2.0-or-later**, as they show Open Social's demo
  content, and so is `drupal/`. The rest is MIT. Take no code from Open Social's theme.
- **The smoke spec finds things as a reader does**: by heading, link name and
  visible text. No class selectors and no framework globals such as
  `window.$nuxt`, so the same spec can pass on a later Nuxt.
- **This repository is public.** Nothing that resolves only on a private
  network may reach a tracked file: no internal URLs, hostnames, repository
  names or issue links, in any file including comments and lock files.
  `npm run lint:private` enforces the URL-shaped half of this.
- **Conventional Commits**, and the same for pull request and merge request
  titles. This repository squash-merges, so the title becomes the commit
  subject, and a prose title breaks the next push to the target branch.
- **No AI tool is credited.** No co-author trailer naming an assistant, no
  generated-with footer, no session link, in commits, descriptions or tracked
  files. The work is the author's. The commit-msg hook rejects it locally, and
  `npm run lint:attribution` and the pipeline check the rest.
- **The coverage floor in `jest.config.js` goes up, never down.**
- **An advisory is accepted by a person, not by the check.** Do not run
  `npm run lint:audit -- --write` to make the audit pass without reading what
  it adds to `tools/audit-accepted.json`.
- **Never bypass the hooks.** If the tools are not installed, install them:
  `npm run tools:install`.

## Layout

| Path               | Purpose                                                                 |
| ------------------ | ----------------------------------------------------------------------- |
| `example.json`     | The example's manifest, which the list of Druxt examples reads          |
| `nuxt.config.js`   | The site: Druxt pointed at the mock, the styles and the bar             |
| `components/`      | This site's own parts, and Druxt's wrappers in `druxt/`                 |
| `pages/`           | The home page, the forms, and the paths Drupal's router leaves out      |
| `server/`          | Signing in to Drupal and out again, and joining as a guest              |
| `store/`           | Who is reading, what stays open, and the comments being sent            |
| `reading-as/`      | The people to read as, and the bar's control for them                   |
| `mock/`            | What the mock answers beyond its recording                              |
| `mixins/`          | What the topic and event pages share                                    |
| `layouts/`         | What stays around every page, and the "Page not found" page             |
| `middleware/`      | Sends who can't write to log in or to join, from a form                 |
| `plugins/`         | Links in Drupal's HTML, and what a request to Drupal needs              |
| `assets/css/`      | Bulma's variables, and the rules Bulma has no part for                  |
| `utils/`           | How Open Social stores things, and what a form sends                    |
| `drupal/`          | The Drupal behind the live site, installed from code                    |
| `.docker/`         | The live site's images. `.lagoon.yml` and `docker-compose.yml` use them |
| `DEMO.md`          | The first-visit guide, in the file list                                 |
| `guide.json`       | The same steps, for "Try it" in the site                                |
| `scripts/`         | What `npm run dev` runs: `@druxt/example-tools` with this preset        |
| `test/`            | Jest tests for the logic, the guide and `tools/`, and the smoke spec    |
| `tools/`           | The lint and test tools, their configuration and the repository checks  |
| `.githooks/`       | Committed hooks, enabled by `npm run tools:install`                     |
| `.gitlab/scripts/` | Content checks, copied from the standard                                |

The configuration files at the root that only point into `tools/`
(`eslint.config.js`, `commitlint.config.js`, `jest.config.js`) are there
because each tool, and the standard's checker, looks for them at the root.

## Commands

```sh
npm install              # the site, as a visitor gets it
npm run dev              # the mock on 3005, the site on 3000
npm run build            # the site built against the mock
npm run tools:install    # the lint and test tools, and the git hooks
npm test                 # unit tests, coverage floor enforced
npm run test:smoke       # the site in a browser, after test:smoke:install
npm run test:smoke:built # the same, on the built site
npm run lint             # every linter that needs no network
npm run lint:audit       # advisories, against the accepted list
```

## Toolchain

Node 22 for the tools, pinned in `.mise.toml`. The site runs on Node 18 and
later. Nuxt 2 builds with webpack 4, which needs Node's legacy OpenSSL
provider on Node 17 and later; `@druxt/example-tools/start` sets it. npm is pinned in
`packageManager`, and the pipeline takes it through corepack.

## Wrappers

- Druxt names an entity's wrapper by its type, its bundle and the display: a
  topic's page is `entity/node/Topic.vue`, and its card is
  `entity/node/topic/Teaser.vue`.
- A page asks for what it links to with `druxt.query.include`. Drupal answers 400
  for a path that none of the field's types has.
- A list gets everything its cards show in one request, from
  `utils/queries.js`. Each card is a `DruxtEntity` with that as its `value`, so it
  makes no request of its own.
- Open Social's filters on groups, memberships, posts and profiles return nothing,
  so those lists are asked for whole.
- Its groups, members and posts are not in Decoupled Router, so `pages/` has the
  paths of the first two.
- A display mode Drupal doesn't have falls back to the default display, and to its
  wrapper. Name wrappers after Drupal's own modes: `teaser`, `small_teaser`,
  `activity`.
- `layouts/default.vue` is the one layout. What has to stay alive while pages change
  goes there, beside `<Nuxt />`. What those parts hold is in `store/stay.js` and
  `store/comments.js`: in memory only, never in the browser's storage, because
  another reader must find none of it.
- Two components that both have a `fetch` can't share one root element. Nuxt keeps
  one key for each element, and the page breaks as it wakes in the browser.
