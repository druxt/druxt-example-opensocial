# Welcome to the Druxt example

This is a whole website, and you are looking at it in your browser. You
install nothing on your computer, and your changes stay inside this example.
Break it as much as you like. To start again, reload the page in StackBlitz,
or run `git checkout . && git clean -fd` in the terminal in GitHub Codespaces.

The site is a community's, from Open Social: its members write topics, plan
events and talk in groups. Druxt draws every page from what Drupal sends, using
Vue components you can edit. The bar at the top changes who is reading: a
visitor, or one of three members. Each choice signs in to Drupal as that person,
and Drupal decides what they see.

Reading tip: this file reads fine as it is. For a formatted view, press the
"Open Preview to the Side" button at the top right of the editor.

## How the screen is laid out

- On the left, the files. This is the code of the site.
- On the right, the site itself, live.
- At the bottom, the terminal, where the site was started.

The first start takes a few minutes. In GitHub Codespaces, GitHub first shows
a warning page about a development port in its place: choose Continue. When
the site appears on the right, you are ready.

The dark bar over the site is the example's own. **Try it** opens the same
steps as below. **Notes** shows and hides the explanations in the pages, and
each one can show what Drupal sent. **Components** outlines the parts of the
page: click one to see the file that draws it, and its code. On a phone, these
two are in the menu. The name on the left goes to the other Druxt examples.

## Four things to try

Each step names a file. Click it in the file list on the left to open it,
or press "Open in the editor" in "Try it". Save with Ctrl+S, or Cmd+S on a
Mac. The site on the right follows.

A change is shown as a diff: the line to take out starts with -, and the
line to put in starts with +. Type the line without its sign.

### 1. Change every topic card at once

Open: components/druxt/entity/node/topic/Teaser.vue

In the template, swap this line:

    - <h2 class="title is-5 mt-1 mb-3">
    + <h2 class="title is-3 mt-1 mb-3">

Save. On the "Topics" page, the title of every card is now bigger, and the page
did not reload.

One file draws all of these cards, on that page, in each group and on each
member's profile.

### 2. Keep something on every page

Open: layouts/default.vue

Swap this line:

    - <!-- Step 2 puts the next events here. -->
    + <StayWindow title="Next events"><ComingUp /></StayWindow>

Save. The next events are now in a small window in the corner. Fold it with its
bar, and go to "Events" and to "Members". It is still there, and still folded.

This file is a Nuxt layout. The page itself is the `<Nuxt />` in the middle. All
that is beside it, such as the menu, stays alive while the pages change.

### 3. Put a part of Drupal on the page

Open: layouts/default.vue

Swap this line:

    - <!-- Step 3 puts a topic from Drupal here. -->
    + <DruxtEntity type="node--topic" uuid="7096e402-ded3-11e5-b86d-9a79f06e9478" mode="teaser" />

Save. One topic from Drupal is now in the corner of every page, drawn by the file
from step 1.

`mode` is the name of a Drupal view mode. Change it to `small_teaser` for a small
row in place of a card.

### 4. Rearrange a topic

Open: components/druxt/entity/node/Topic.vue

Swap this line:

    - <header class="os-top is-flex is-flex-direction-column">
    + <header class="os-top is-flex is-flex-direction-column-reverse">

Save, and open any topic. The picture is now under the title.

To take a part away, delete its line. To move a part, move its line.

## Look around

- Open a topic from the home page. It opens over the stream, and Back returns you
  to the same place.
- Press "Keep open" under a topic, and go to other pages. It stays in the corner,
  with what you typed.
- Press "Find anything", or the / key, on any page.
- Open a group and move down. Its tabs follow, and each tab is an address.
- Point at a member's name for a card about them.

## See what Drupal sends

There is no Drupal site here. A mock replays the answers a real Open Social
gave, to each of its members. To see one of those answers, replace everything
after the site's address with:

    /jsonapi/post/post

Then choose another reader in the bar, and open it again. The address is the
same, and the list is not.

## Write something

As a member, press "Write a topic" or "Plan an event" at the top. A topic you are
writing stays in the corner while you look at other pages. You can edit
and delete what you wrote, and comment on what others did. The mock keeps it in
its memory, so it is gone when you start the site again.

## Turning the bar off

The bar's buttons hide the notes and the components, and the browser remembers
it.

To have the site alone, open nuxt.config.js. The "druxtExample" section is
what the bar, the notes and the rest read. Put this in place of the whole
section:

    druxtExample: false,

The site draws none of them then. They come from the `@druxt/example-tools`
package, which every Druxt example shares.

## Where to go next

- The Druxt documentation: <https://druxtjs.org>
- Bulma, which the site is drawn with: <https://bulma.io>
- Open Social: <https://www.getopensocial.com>
- This example's code: <https://github.com/druxt/druxt-example-opensocial>
- README.md, in the file list, explains how the example is built.
