# Contributing

This example follows the Druxt repository standard. The git hooks run
the lint checks, the unit tests and the check of the commit message. CI runs those
too, on GitLab and on GitHub, and adds the build, the browser tests, the
dependency audit and the check of Renovate's settings.

## Two installs

The root package is the site, and nothing else. StackBlitz installs it for
every visitor, so it holds only what the site needs to run:

```sh
npm install
npm run dev
```

The lint and test tools are a package of their own, in `tools/`, with their
own lock file. Install them when you mean to change something:

```sh
npm run tools:install
```

That also enables the committed hooks in `.githooks/`, unless git already runs
hooks from another directory. The tools need Node 22, which `.mise.toml` pins.
The site itself runs on Node 18 and later.

Playwright is a third package, in `test/`, beside the smoke spec:

```sh
npm run test:smoke:install
```

Install all three before you commit. The pre-commit hook runs knip, which reads
what is installed to tell a dependency from a file, and the unit tests, which
load Druxt from the site's own packages.

Never add a development tool to the root `package.json`. Add it to
`tools/package.json`, with a script there, and a root script that runs it
through `node tools/run.mjs`. A root script whose tools are not installed says
so, and so do the hooks.

Only the smoke spec needs a browser:

```sh
npx --prefix test playwright install chromium
```

## Commits

Conventional Commits, and the same for pull request and merge request titles.
This repository squash-merges, so the title becomes the commit subject, and a
prose title breaks the next push to the target branch.

No AI tool is credited. A co-author trailer naming an assistant, a
generated-with footer or a session link is rejected wherever it appears, in
commits, descriptions and tracked files. The commit-msg hook catches it first,
and `npm run lint:attribution` and the pipeline check the rest.

## Checks

| Command                    | What it checks                                                  |
| -------------------------- | --------------------------------------------------------------- |
| `npm run lint`             | Every linter below that needs no network                        |
| `npm run lint:js`          | ESLint, over the site, the scripts, the tests and the tools     |
| `npm run lint:format`      | Prettier. `npm run lint:format:fix` rewrites                    |
| `npm run lint:md`          | markdownlint                                                    |
| `npm run lint:cspell`      | Spelling. New words go in `.cspell-project-words.txt`           |
| `npm run lint:knip`        | Dependencies that are unused, or used and not declared          |
| `npm run lint:private`     | Private hosts in tracked files                                  |
| `npm run lint:attribution` | AI attribution in commits and tracked files                     |
| `npm run lint:audit`       | Advisories in what the site installs, against the accepted list |
| `npm run lint:renovate`    | The Renovate configuration. Fetches Renovate, so it is slow     |
| `npm test`                 | The unit tests, with the coverage floor                         |
| `npm run build`            | The site, built against the mock                                |
| `npm run test:smoke`       | The site in a browser, on the mock                              |
| `npm run test:smoke:built` | The same, on the built site                                     |

## Tests

`npm test` runs Jest over `test/`, with a coverage floor in `jest.config.js`
measured from this repository's own tests. The floor goes up, never down. If a
change drops coverage, the change needs a test.

The tests cover the guide's steps, the sign-in, what the site does with Drupal's
answers, the mock's extension and the tools. They need the tools and the site
installed, and no browser. The bar, what it opens
and the scripts that start the site are `@druxt/example-tools`, which is tested in
its own repository.

The site itself is checked in a browser: `npm run test:smoke` runs
`test/smoke.spec.mjs` with Playwright, which starts the site on the mock and
reads the pages. `SMOKE_BASE_URL` names a site that is already running, and
then nothing is started. A build is not enough: an entity with no
wrapper shows its bare fields, with no error, so the spec looks for words that only a
wrapper renders. It finds them by heading, link name and visible text, never
by a class or a framework global, so that the same spec can pass on a later
Nuxt. When you add a wrapper, add a line to the spec that fails without it. The spec
writes topics, events and comments, so never point it at a site you want to keep
as it is.

## The live site

The live site runs on Lagoon from the `production` branch. It reads a Drupal of
its own, which [drupal/](drupal/README.md) installs from code at each deploy. The
site is the only way in: Drupal has no public address.

| Service   | What it is                                   |
| --------- | -------------------------------------------- |
| `app`     | The site, at `social.demo.druxtjs.org`       |
| `nginx`   | Drupal, with `php` beside it                 |
| `cli`     | Installs the demo, and puts it back each day |
| `mariadb` | Drupal's database                            |

| To                 | Do this                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------- |
| Put `1.0.x` live   | Open a pull request from `1.0.x` into `production`, and choose **Create a merge commit**    |
| Fix the live site  | Fix it on `1.0.x` first, then put `1.0.x` live                                              |
| Take a change back | Revert it on `1.0.x`, then put `1.0.x` live. A later merge skips what `production` reverted |

A squash into `production` makes the next pull request conflict.

To try the images:

```sh
docker compose up --build --detach
docker compose exec cli .devtools/provision
docker compose exec cli .devtools/demo-snapshot
```

Then open <http://localhost:3000>. The image of the site is built against the
mock, as there is no Drupal while an image is built. The mock is a recording of
the same Open Social, at the version `drupal/composer.json` names. Change both
together.

### Guests

On the live site a visitor can join as a guest and write. The mock makes no
guests, so `npm run dev` shows nothing of it, and `test/guests.spec.mjs` is
skipped there. With `SMOKE_BASE_URL` it fails on a site that makes no guests. To work on it, run [the Drupal in drupal/](drupal/README.md) with
the site in front of it:

```sh
PROXIES=1 DRUXT_BASE_URL=http://127.0.0.1:8888 npm run dev
SMOKE_BASE_URL=http://localhost:3000 npm test --prefix test -- guests
```

The other tests in `test/` that write do so as the demo's people, who can't write
there, so those are skipped in turn.

After the first deploy, check that Lagoon has one proxy, and that a visitor can't
choose their address:

- Join from two networks. The `flood` table has two addresses, and neither is a
  private one.
- Join again from one of them, with an address of your own making in the request:

  ```sh
  curl --include --header 'X-Forwarded-For: 198.51.100.200' \
    --header 'Sec-Fetch-Site: same-origin' --data 'to=/' https://example.com/join
  ```

  The table has the address it had for that network, and not the one you made up.

Then see that nothing reaches the site without that proxy: the only routes to it
are the ones Lagoon lists.

## Dependency advisories

`npm run lint:audit` audits what a visitor installs. Nuxt 2 is at the end of
its life and its tree carries advisories no update clears, so the ones already
read are listed in `tools/audit-accepted.json`, each with the dependency that
brings it in, and the file says why each of those dependencies stays as it is.
The check fails on a high or critical advisory that is not listed.

When it fails, update the dependency if an update clears the advisory. If none
does, read the advisory. If it is acceptable here, run `npm run lint:audit --
--write`. That lists every high and critical advisory there is now, so read each
one it adds. Add a reason if an advisory arrives through a dependency the file
has none for. If one of them is not acceptable, replace the dependency: taking
its line out lasts only until the next `--write`.

## Private hosts

This repository is public. Nothing that resolves only on a private network may
reach a tracked file, as a URL, in a comment or in a lock file. `npm run
lint:private` checks the URL-shaped half of this and runs in the pipeline.
