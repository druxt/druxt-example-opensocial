# The Drupal behind the live demo

[Open Social](https://www.drupal.org/project/social) 17 on Drupal 11.5, with its demo community and the modules a [Druxt](https://druxtjs.org) site reads. The site in the rest of this repository runs on a recording, so you only need this to run the live demo.

| Script                    | What it does                                                                    |
| ------------------------- | ------------------------------------------------------------------------------- |
| `.devtools/provision`     | Installs the demo from code. It empties the database it is given                |
| `.devtools/demo-snapshot` | Keeps the database and the files as they are                                    |
| `.devtools/demo-reset`    | Puts them back. What visitors wrote is gone, and everyone is signed out         |
| `.devtools/demo-content`  | Draws over the demo's photographs, and moves its email addresses to example.com |
| `.devtools/harden.php`    | Takes away the permissions a public demo can't give                             |

While the first and the third run, Drupal answers 503. If one fails, it goes on doing so until a later run succeeds.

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
| JSON:API writes                 | Topics, events and comments. The routes that write anything else are gone                     |
| The admin account               | A random password that nobody is told. `drush user:login` is the way in, from inside the host |

`harden.php` has the permissions. The [`opensocial_demo`](html/modules/custom/opensocial_demo) module has the rest. Its settings list the types JSON:API may write and the routes that nobody may use.

## Add a module

Put it in `html/modules/custom/`. `provision` enables every module there, after the limits above are in place. To let JSON:API write another type, add it to `writes` in `opensocial_demo.settings`, then rebuild the routes.

## Licence

[GPL-2.0-or-later](LICENSE), as Drupal and Open Social are. The rest of the repository is MIT. The pictures are drawn by `.devtools/pictures.php`, as Open Social's photographs name no licence.
