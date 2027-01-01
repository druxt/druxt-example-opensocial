# Druxt example: Open Social

[![CI](https://github.com/druxt/druxt-example-opensocial/actions/workflows/ci.yml/badge.svg?branch=1.0.x)](https://github.com/druxt/druxt-example-opensocial/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](#licence)

[Open Social](https://www.getopensocial.com)'s demo community, built with [Druxt](https://druxtjs.org) and drawn with [Bulma](https://bulma.io). Read it as a visitor or as one of its members, and Drupal decides what you see. It runs on [recorded responses](https://github.com/Decipher/decoupled-drupal-mock), so you don't need a Drupal site.

[![A member's home page: a profile, a stream of posts and the events coming up](docs/poster-wide.webp)](https://stackblitz.com/github/druxt/druxt-example-opensocial/tree/1.0.x?file=DEMO.md)

## Try it

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz_small.svg)](https://stackblitz.com/github/druxt/druxt-example-opensocial/tree/1.0.x?file=DEMO.md)
[![Open in GitHub Codespaces](https://img.shields.io/badge/Open_in_GitHub_Codespaces-24292f?logo=github&logoColor=white)](https://codespaces.new/druxt/druxt-example-opensocial?quickstart=1)

Or on your own machine:

```sh
npm install
npm run dev
```

Open <http://localhost:3000>. Press **Try it** in the bar for four small changes to make, which [DEMO.md](DEMO.md) has too. **Notes** shows and hides the explanations in the pages, and **Components** shows which file draws each part, and its code.

| Visitor                                                      | Member                                                                    | Board member                                                                                    |
| ------------------------------------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| ![A welcome banner over the public posts](docs/visitor.webp) | ![Topics from the whole community, with their pictures](docs/topics.webp) | ![A group closed to all but its members, with the topics and events in it](docs/committee.webp) |

## What it shows

- One site that each member sees differently, because Drupal answers each differently
- Signing in with Drupal's own session, which no script on the page can read
- Topics, events and comments a member writes, edits and deletes, through Druxt's entity form
- Groups with their stream, topics, events and members
- The main menu and the lists, which are Drupal's own
- Windows, a draft and a search that stay as the page changes

## What stays as the page changes

Nuxt changes the page and leaves the layout alone. So these are in `layouts/default.vue`, and keep their state from one page to the next:

| A draft, on another page                                                              | A topic, over the list                                                                     | Find anything                                                                           |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| ![A half-written topic in a window in the corner of the events page](docs/draft.webp) | ![A topic open over the list it came from, with its picture and its group](docs/over.webp) | ![A search box over the groups page, with events and groups that match](docs/find.webp) |

| Component          | What it does                                                                         |
| ------------------ | ------------------------------------------------------------------------------------ |
| `DraftTopic.vue`   | Holds a topic being written, until Drupal has it                                     |
| `KeptItem.vue`     | Keeps a topic or an event open in the corner, with its comments                      |
| `PageOver.vue`     | Opens a topic over the page it is linked from. A reload gives the topic its own page |
| `FindAnything.vue` | Finds what the reader may read. Press `/` on any page                                |
| `SiteMessage.vue`  | Says what Drupal did with a change, on whichever page the member is by then          |

## Who reads what

**Reading as** in the bar signs in to Drupal as that person. The site itself hides nothing by reader.

| Reader       | Topics and events | Posts | Reads                                      |
| ------------ | ----------------- | ----- | ------------------------------------------ |
| Visitor      | 8                 | 4     | What is public                             |
| Member       | 21                | 15    | And what is for the community              |
| Board member | 23                | 18    | And what is for the Springfield board only |
| Site manager | 23                | 18    | Everything, in a group or not              |

## How it works

Druxt draws each part of a page with the Vue component that matches its name in Drupal:

| In Drupal             | In `components/druxt/`                  |
| --------------------- | --------------------------------------- |
| A topic               | `entity/node/Topic.vue`                 |
| A topic in a list     | `entity/node/topic/Teaser.vue`          |
| An event              | `entity/node/Event.vue`                 |
| A post with a picture | `entity/post/photo/Activity.vue`        |
| A comment             | `entity/comment/Comment.vue`            |
| A group               | `entity/group/FlexibleGroup.vue`        |
| The view of topics    | `view/LatestTopicsPageLatestTopics.vue` |
| The main menu         | `menu/Main.vue`                         |

| Part of signing in | Where                      | What it does                                             |
| ------------------ | -------------------------- | -------------------------------------------------------- |
| The session        | `server/session.js`        | Logs in to Drupal, and gives the browser Drupal's cookie |
| Who is reading     | `store/reader.js`          | Asks Drupal, once for each page the server draws         |
| The page           | `plugins/reader.server.js` | Marks it private, so that no cache keeps it              |
| A write            | `plugins/drupal.client.js` | Sends Drupal's own token with it                         |

## Use your own Drupal

```sh
DRUXT_BASE_URL=https://drupal.example.com npm run dev
```

The site needs Open Social with its demo content, and the [Druxt module](https://www.drupal.org/project/druxt). JSON:API must accept writes.

## Good to know

- What you write is in the mock's memory. It is gone when the mock stops.
- Writing a post, likes and joining a group are only on the live site, for guests. The mock doesn't accept them. Enrolling in an event isn't here.
- A list asks Drupal for 50 at most, which is more than this demo has. On a larger site, what comes after that is missing, and a group that isn't in the list has no page.
- Drupal's own search isn't in the recording. **Find anything** matches names, not text, and only the first 50 groups and members.
- A visitor sees letters in place of faces. Open Social keeps its members' pictures for members.
- This is a demo: each password is the same as its username. The login page has a button for each member.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers the tests and code checks. Questions are welcome on the [Druxt Discord](https://discord.druxtjs.org).

## Licence

[MIT](LICENSE), except the screenshots in `docs/`. They show [Open Social](https://www.drupal.org/project/social)'s demo content, which is GPL-2.0-or-later. So is [drupal/](drupal/README.md), the Drupal behind the live site.
