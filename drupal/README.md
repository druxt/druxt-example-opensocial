# The Drupal behind the live demo

[Open Social](https://www.drupal.org/project/social) 17 on Drupal 11.5, with its demo community and the modules a [Druxt](https://druxtjs.org) site reads. The site in the rest of this repository runs on a recording, so you only need this to run the live demo.

| Script                      | What it does                                                                    |
| --------------------------- | ------------------------------------------------------------------------------- |
| `.devtools/provision`       | Installs the demo from code. It empties the database it is given                |
| `.devtools/demo-snapshot`   | Keeps the database and the files as they are                                    |
| `.devtools/demo-reset`      | Puts them back. What visitors wrote is gone, and everyone is signed out         |
| `.devtools/event-dates.php` | Moves the demo's events on by the days since the copy, after a reset            |
| `.devtools/demo-content`    | Draws over the demo's photographs, and moves its email addresses to example.com |
| `.devtools/harden.php`      | Takes away the permissions a public demo can't give                             |

While the first and the third run, Drupal answers 503. Each waits until the web server really does, before it touches the database. If one fails, Drupal goes on answering 503 until a later run succeeds.

## Try it on your machine

It needs PHP 8.4, Composer, and an empty MariaDB or MySQL database.

```sh
cd drupal
composer install
export DRUPAL_DB_URL=mysql://user:password@127.0.0.1:3306/opensocial
export SITE_URL=http://localhost:3000
.devtools/provision
cd html && php -S 127.0.0.1:8888 ../.devtools/router.php
```

Then start the site, from the root of the repository:

```sh
DRUXT_BASE_URL=http://127.0.0.1:8888 npm run dev
```

`SITE_URL` is the site's address, not Drupal's. Drupal uses it in every link it makes.

## What is closed

Everyone knows the password of every demo account. So nothing here depends on who signs in.

| What                            | How it is closed                                                                              |
| ------------------------------- | --------------------------------------------------------------------------------------------- |
| Registration, password requests | `user.settings`, and the routes are closed                                                    |
| Names, emails, passwords        | No account can change or cancel an account or a profile, its own as well                      |
| Email                           | The transport sends nothing, and the routes that invite an address are closed                 |
| Uploads                         | No account can edit a field that holds a file, and the upload route is closed                 |
| Administration                  | The site manager and the content manager keep what a member has, and what reads more          |
| JSON:API writes                 | Topics, events, comments and posts. The routes that write anything else are gone              |
| The admin account               | A random password that nobody is told. `drush user:login` is the way in, from inside the host |

`harden.php` has the permissions. The [`opensocial_demo`](html/modules/custom/opensocial_demo) module has the rest. Its settings list the types JSON:API may write and the routes that nobody may use.

## Guests

A visitor can join as a guest and write, with no email address and no password. The [`opensocial_guests`](html/modules/custom/opensocial_guests) module makes the account.

- Each guest is in one space. Somebody who joins with an invite link is in the space of who shared it.
- What a guest writes, and the guest, are seen from their own space alone. For everyone else they are not there: Drupal answers 404, and no list or number has them.
- The demo's own people only read. Drupal tells them to join.
- A guest writes posts, topics, events and comments, as plain text with no links.
- A guest likes things, and takes a like back. The number has everyone's likes and those of the guest's space. Everyone else has the number without them.
- A guest joins and leaves the groups that anybody can join. They then read what is for its members, and post in it. Others don't find them among the members, or in the number of them.
- The daily reset takes every space away.

Every entity that comes from a guest gets a mark in one table, `opensocial_guests_mark`. These read it:

| Part                                       | What it keeps apart                                       |
| ------------------------------------------ | --------------------------------------------------------- |
| `Hook/Isolation.php`                       | Access to an entity or a reference to one, and every list |
| `ParamConverter/ParamConverterManager.php` | Paths: a hidden thing is a page that isn't there          |
| `Cache/`                                   | What Drupal keeps: each space has its own copy            |
| `Comment/CommentStatistics.php`            | The number of comments on what everyone reads             |
| `VoteResults.php`, `Entity/`               | The number of likes, and the members of a group           |
| `Activities.php`                           | The lines in Drupal's own streams                         |

The first three name no type of content, so they hold for one that you add. Drupal keeps some numbers and lists with no word of who reads. The rest are for those.

### Likes and groups

Posts go through JSON:API, as topics do. Two things can't, so the module has a route for each. Both take JSON and Drupal's `X-CSRF-Token`, and only from a guest.

| Route                            | Body                                                 | Why                                                           |
| -------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------- |
| `POST /opensocial/guests/like`   | `{ "type": "post--post", "id": "…", "liked": true }` | To JSON:API a like is always on a node, even one on a post    |
| `POST /opensocial/guests/member` | `{ "type": "group--…", "id": "…", "member": true }`  | JSON:API asks who may join a group without saying which group |

`GET /opensocial/guests` has the likes a guest sees, beside their invite.

The administrator reads everything.

### Limits

They are in `opensocial_guests.settings`.

| Setting              | Default | What it is                                                        |
| -------------------- | ------- | ----------------------------------------------------------------- |
| `guests_per_address` | 10      | Guests that one address makes in an hour. An IPv6 `/64` is one    |
| `guests_per_space`   | 10      | Guests in one space                                               |
| `writes`             | 20      | Times a guest creates or changes something in ten minutes         |
| `clicks`             | 60      | Times a guest likes, joins or leaves something in ten minutes     |
| `line`               | 120     | Characters in a title or a place                                  |
| `text`               | 2000    | Characters in a text                                              |
| `words`              | 20      | Words that are refused, whole. The list was written for this demo |

The address is the one the site gives. It counts from the right of `X-Forwarded-For`, over as many proxies as `PROXIES` says, because a visitor can write anything further left. The image of the site has `PROXIES=1`, for Lagoon's one. If your host has another proxy in front, make it 2. `docker-compose.yml` has 0, as its port is open with no proxy in front, and the address is then the connection's. If `PROXIES` is too low, all visitors share one limit. If it is too high, a visitor can choose their address.

### Tests

They need a Drupal that runs, and they write in it. Never run them on a demo that people visit.

```sh
export DRUPAL_CRON='vendor/bin/drush cron'
DRUPAL_URL=http://127.0.0.1:8888 node --test 'tests/*.test.mjs'
vendor/bin/drush php:script tests/inside.php
DRUPAL_URL=http://127.0.0.1:8888 tests/prove
```

The first asks Drupal as two spaces, a visitor and the demo's people, on every way in. Drupal makes the lines of its own streams at its cron, so without `DRUPAL_CRON` the tests of those are skipped. The second tests the word filter, that Drupal keeps no address, and what a guest does to the numbers that Drupal keeps. The third takes the access code away, and passes if the other two then fail. `test/guests.spec.mjs` has the same in a browser.

## Add a module

Put it in `html/modules/custom/`. `provision` enables every module there, after the limits above are in place. To let JSON:API write another type, add it to `writes` in `opensocial_demo.settings`, then rebuild the routes.

## Licence

[GPL-2.0-or-later](LICENSE), as Drupal and Open Social are. The rest of the repository is MIT. The pictures are drawn by `.devtools/pictures.php`, as Open Social's photographs name no licence.
