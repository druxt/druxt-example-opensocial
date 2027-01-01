# Changelog

Changes to this example are recorded here. The format is
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- The example: Open Social's demo community on Druxt 0.26.0 and Nuxt 2, from
  decoupled-drupal-mock's Open Social preset, with no Drupal site. Its tools and
  pipeline are the ones the Druxt examples share.
- "Reading as" in the bar: a visitor and three members. A choice signs in to
  Drupal, and Drupal decides what the pages have.
- Pages for the home stream, groups, topics, events and members, drawn with Bulma
  1.0.4. Each thing says who can read it.
- Forms for a member's own topics, events and comments.
- A draft, a topic kept open, a search and messages that stay as the page
  changes. A topic opens over the list it is linked from.
- `DRUXT_BASE_URL`, which names a real Drupal for `npm run dev` and
  `npm run build` to read. No mock starts when it is set. `DRUXT_MOCK_PORT`
  moves the mock.
- `example.json`, the manifest the list of Druxt examples reads.
- A smoke spec, `test/smoke.spec.mjs`, run by Playwright from a package of its
  own in `test/`.
- Four things to try, in `DEMO.md` and in the site.
- The bar that the Druxt examples share, from `@druxt/example-tools`.
- A Drupal for the live site, in `drupal/`: Open Social with its demo community,
  installed from code and put back to fresh content once a day. It is
  GPL-2.0-or-later. The reset moves the demo's events on, so some are always
  coming up.
- Guests on the live site: a visitor joins with one press, writes topics, events
  and comments, and invites others with a link. Only the people in a space see
  what is in it.
- Guests post in the home stream and in groups, like things, and join the groups
  that anybody can join. None of it changes a number or a list for anyone else.
- Files for hosting the site and its Drupal on Lagoon.
- The login page has a button for each of the demo's members. One press logs in.

### Fixed

- The stream and a group's page no longer carry a component's data as attributes,
  such as `comments="[object Object]"`.
- A link to another site in Drupal's main menu goes there.
- The lists of topics and events keep their space under the filter bar with the
  notes off.
- The form for a topic or an event asks for its text, which Open Social needs.
- A sign-in tells Drupal the visitor's address, when a host in front of the site
  gives it. Drupal counted every visitor's wrong passwords together.
- A second deploy, and the daily reset, wait until Drupal's web server turns
  visitors away. It could serve a page from a half-installed database, and the
  install then failed.

### Removed

- The first prototype: its Tailwind site, and its Drupal 9 site for Gitpod.
