import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const GUIDE = JSON.parse(readFileSync(new URL('../guide.json', import.meta.url), 'utf8'))

// The smoke spec: what a visitor to the site sees and does, and nothing about
// how the site is built. It names pages by their headings and links by their
// words, so it reads the same site whether Nuxt 2 or a later Nuxt renders it.
// A port of the site to another Druxt line is done when this file, unchanged,
// passes on it.
//
// An entity the site has no wrapper for is not an error: it shows its bare
// fields, and the build stays green. So each test asks for what only a
// rendered component has: its button, its link or its place on the page.
//
// It writes topics, events and comments, and deletes them again.

// One width for every run: the menu is a row at this width.
test.use({ viewport: { width: 1440, height: 900 } })

/** On a test that writes as one of the demo's people. Where Drupal has guests, only they write. */
const WRITES = { tag: '@writes' }

test.beforeEach(async ({ request }, { tags }) => {
  if (!tags.includes(WRITES.tag)) return
  test.skip((await request.get('/join')).ok(), 'Only guests write here: see guests.spec.mjs')
})

// A test that is skipped has none, and is asked for them all the same.
let errors = []

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
  // Vue's word for a page that wakes up as another than the server sent.
  page.on('console', (message) => {
    if (/hydration|not matching|mismatch/i.test(message.text())) errors.push(message.text())
  })
})

// A page that throws still paints what the server sent, and then does nothing.
test.afterEach(() => {
  expect(errors).toEqual([])
})

/** The site's own menu, among the page's other navigation. */
const menu = (page) => page.getByRole('navigation', { name: 'Main', exact: true })
const bar = (page) => page.getByRole('navigation', { name: 'About this example' })

/** The page itself, without the header around it. */
const content = (page) => page.getByRole('main')

/** A heading on the page, by its words. */
const heading = (page, name, level = 1) =>
  content(page).getByRole('heading', { level, name, exact: true })

/** A topic or an event that opened over the list it was in. */
const over = (page) => page.getByRole('dialog')
const overHeading = (page, name) => over(page).getByRole('heading', { level: 1, name, exact: true })

const panel = (page, name) => page.getByRole('complementary', { name, exact: true })

/** Opens a page as one of the demo's people. */
const readAs = (page, reader, path = '/') => page.goto(`${path}?reader=${reader}`)

/** Tries until a button does what it should: it is there before Nuxt can hear it. */
const until = (does) => expect(does).toPass({ timeout: 20000 })
const press = (button, name, value) =>
  until(async () => {
    if ((await button.getAttribute(name)) !== value) await button.click()
    await expect(button).toHaveAttribute(name, value, { timeout: 500 })
  })

/** All of the stream, which starts with a few. */
const showAll = async (page) => {
  const more = content(page).getByRole('button', { name: 'Show more' })
  await until(async () => {
    if (await more.isVisible()) await more.click()
    await expect(more).toBeHidden({ timeout: 500 })
  })
}

// What Open Social's demo has for each of them.
const READERS = [
  {
    id: 'visitor',
    name: 'Visitor',
    content: 8,
    posts: 4,
    greeting: 'A visitor reads the public content.',
  },
  {
    id: 'chrishall',
    name: 'Member',
    content: 21,
    posts: 15,
    greeting: 'Drupal decides what Chris reads.',
  },
  {
    id: 'susanwilliams',
    name: 'Board member',
    content: 23,
    posts: 18,
    greeting: 'Drupal decides what Susan reads.',
  },
  {
    id: 'benflorez',
    name: 'Site manager',
    content: 23,
    posts: 18,
    greeting: 'Drupal decides what Ben reads.',
  },
]
const counted = ({ content, posts }) => `returns ${content} topics and events and ${posts} posts`

// What only the board committee reads.
const COMMITTEE = {
  event: { path: '/node/23', title: 'Financial update' },
  post: 'Look how amazing the library looks',
}

// The port answers with the loading page, then with Nuxt's build progress, long
// before it answers with the site.
test.beforeAll('the site is up', async ({ request }) => {
  test.setTimeout(300000)
  await expect
    .poll(async () => (await request.get('/')).text(), { timeout: 290000 })
    .toMatch(/<title[^>]*>Home \| Open Social/)
})

test.describe('smoke: who is reading', () => {
  for (const reader of READERS) {
    test(`${reader.name} gets what Drupal has for them`, async ({ page }) => {
      await readAs(page, reader.id)
      await expect(content(page)).toContainText(reader.greeting)
      await expect(content(page)).toContainText(counted(reader))
      await expect(
        page
          .getByRole('group', { name: 'Reading as' })
          .getByRole('button', { name: reader.name, exact: true })
      ).toHaveAttribute('aria-pressed', 'true')
    })
  }

  test('the site manager is named as one, on every page', async ({ page }) => {
    await readAs(page, 'benflorez')
    await expect(content(page).getByText('Site manager', { exact: true })).toBeVisible()
    await page.goto('/community-events')
    await expect(
      page.getByRole('group', { name: 'Reading as' }).getByRole('button', { pressed: true })
    ).toHaveText('Site manager')
  })

  test('a visitor is welcomed, and meets no member controls', async ({ page }) => {
    await page.goto('/')
    await expect(content(page).getByText('log in to your community')).toBeVisible()
    await expect(menu(page).getByRole('link', { name: 'Log in' })).toBeVisible()
    await expect(menu(page).getByRole('link', { name: 'Write a topic' })).toHaveCount(0)
    await expect(content(page).getByText('Public', { exact: true }).first()).toBeVisible()
    await expect(content(page).getByText('Community', { exact: true })).toHaveCount(0)
    await expect(content(page).getByText('Group members', { exact: true })).toHaveCount(0)
  })

  test("the committee's content is there for Susan, and not for Chris", async ({ page }) => {
    await readAs(page, 'susanwilliams')
    await showAll(page)
    await expect(content(page).getByText(COMMITTEE.post)).toBeVisible()
    await expect(content(page).getByText('Group members', { exact: true }).first()).toBeVisible()
    await page.goto('/community-events')
    await expect(content(page).getByRole('link', { name: COMMITTEE.event.title })).toBeVisible()
    await page.goto(COMMITTEE.event.path)
    await expect(heading(page, COMMITTEE.event.title)).toBeVisible()

    await readAs(page, 'chrishall')
    await expect(content(page)).toContainText('returns 21')
    await showAll(page)
    await expect(content(page).getByText(COMMITTEE.post)).toHaveCount(0)
    await expect(content(page).getByText('Group members', { exact: true })).toHaveCount(0)
    await page.goto('/community-events')
    await expect(content(page).getByRole('link', { name: 'Informal meeting' })).toBeVisible()
    await expect(content(page).getByRole('link', { name: COMMITTEE.event.title })).toHaveCount(0)
    await page.goto(COMMITTEE.event.path)
    await expect(heading(page, 'Page not found')).toBeVisible()
    await expect(page.getByText(COMMITTEE.event.title)).toHaveCount(0)
  })

  test('the bar changes who reads the page a reader is on', async ({ page }) => {
    await page.goto('/community-events')
    const choose = (name) =>
      page
        .getByRole('group', { name: 'Reading as' })
        .getByRole('button', { name, exact: true })
        .click()
    await expect(heading(page, /^Events/)).toContainText('7')
    await until(async () => {
      await choose('Board member')
      await expect(content(page).getByText('Financial update')).toBeVisible({ timeout: 5000 })
    })
    await expect(page).toHaveURL(/\/community-events$/)
    await until(async () => {
      await choose('Visitor')
      await expect(content(page).getByText('Financial update')).toBeHidden({ timeout: 5000 })
    })
    await expect(menu(page).getByRole('link', { name: 'Log in' })).toBeVisible()
  })

  test('no reader is sent the page of another, when they ask at once', async ({
    baseURL,
    playwright,
  }) => {
    const readers = [READERS[1], READERS[2], READERS[0]]
    const contexts = await Promise.all(
      readers.map(() => playwright.request.newContext({ baseURL }))
    )
    // Signed in at once too.
    await Promise.all(contexts.map((context, i) => context.get(`/?reader=${readers[i].id}`)))
    const rounds = Array.from({ length: 6 }, (_, round) => round)
    await Promise.all(
      rounds.flatMap(() =>
        readers.map(async (reader, i) => {
          const home = await contexts[i].get('/')
          expect(home.headers()['cache-control']).toBe('private, no-store')
          const html = await home.text()
          expect(html).toContain(counted(reader))
          for (const { greeting, ...other } of readers) {
            const own = other.id === reader.id
            expect(html.includes(greeting), `${other.name} on the page of ${reader.name}`).toBe(own)
            expect(html.includes(counted(other))).toBe(own)
          }
          if (reader.id !== 'susanwilliams') expect(html).not.toContain(COMMITTEE.post)
          const event = await (await contexts[i].get(COMMITTEE.event.path)).text()
          expect(event.includes(COMMITTEE.event.title)).toBe(reader.id === 'susanwilliams')
          const posts = await (await contexts[i].get('/jsonapi/post/photo')).text()
          expect(posts.includes(COMMITTEE.post)).toBe(reader.id === 'susanwilliams')
        })
      )
    )
    await Promise.all(contexts.map((context) => context.dispose()))
  })

  test('the session is out of reach of the page', async ({ context, page }) => {
    await readAs(page, 'chrishall')
    const session = (await context.cookies()).filter(({ name }) => /^S?SESS/.test(name))
    expect(session).toHaveLength(1)
    expect(session[0].httpOnly).toBe(true)
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/SESS|logout/)
    expect(await page.content()).not.toContain(session[0].value)
  })

  test('one press logs in as a member of the demo, with no JavaScript', async ({
    baseURL,
    browser,
  }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
    const page = await context.newPage()
    for (const [index, name] of [
      [1, 'Chris Hall Member'],
      [2, 'Susan Williams Board member'],
      [3, 'Ben Flórez Site manager'],
    ]) {
      await page.goto('/user/login')
      await content(page).getByRole('button', { name, exact: true }).click()
      await expect(content(page)).toContainText(READERS[index].greeting)
    }
    await context.close()
  })

  test('signing in and out works with no JavaScript', async ({ baseURL, browser }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/user/login')
    await page.getByLabel('Username').fill('chrishall')
    await page.getByLabel('Password').fill('wrong')
    await content(page).getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('alert')).toContainText('does not know that name')
    await page.getByLabel('Username').fill('chrishall')
    await page.getByLabel('Password').fill('chrishall')
    await content(page).getByRole('button', { name: 'Log in' }).click()
    await expect(content(page)).toContainText(counted(READERS[1]))
    await content(page).getByRole('link', { name: 'Log out' }).click()
    await expect(content(page)).toContainText(counted(READERS[0]))
    await context.close()
  })
})

test.describe('smoke: what a member writes', () => {
  test('a visitor is asked to log in first', WRITES, async ({ page }) => {
    await page.goto('/node/add/topic')
    await expect(page).toHaveURL(/\/user\/login$/)
    await page.goto('/node/3')
    await expect(page.getByRole('textbox', { name: 'Your comment' })).toHaveCount(0)
  })

  test('a topic, and the comments on it', WRITES, async ({ page }) => {
    await readAs(page, 'chrishall')
    // The form's own address, which the menu's link leads to without JavaScript.
    await page.goto('/node/add/topic')
    await expect(heading(page, 'Write a topic')).toBeVisible()
    const publish = content(page).getByRole('button', { name: 'Publish' })
    await until(async () => {
      await publish.click()
      await expect(page.getByText('Give it a title.')).toBeVisible({ timeout: 500 })
    })
    await page.getByLabel('Title').fill('Smoke: a reading club')
    await page.getByLabel('Kind', { exact: true }).selectOption({ label: 'Dialog' })
    await page.getByLabel('Text').fill('One book <b>a month</b>.')
    await publish.click()
    await expect(heading(page, 'Smoke: a reading club')).toBeVisible()
    await expect(page).toHaveURL(/\/node\/\d+$/)
    const address = page.url()
    // What a member types is words, and never a part of the page.
    await expect(content(page).getByText('One book <b>a month</b>.')).toBeVisible()

    await page.getByRole('textbox', { name: 'Your comment' }).fill('Count me in.')
    await content(page).getByRole('button', { name: 'Send' }).click()
    await expect(content(page).getByText('Count me in.')).toBeVisible()
    await expect(heading(page, '1 comment', 2)).toBeVisible()
    const comments = content(page).getByRole('button', { name: 'Edit', exact: true })
    await comments.click()
    await page.getByRole('textbox', { name: 'Change your comment' }).fill('Count me out.')
    await content(page).getByRole('button', { name: 'Save' }).click()
    await expect(content(page).getByText('Count me out.')).toBeVisible()
    await page.reload()
    await expect(content(page).getByText('Count me out.')).toBeVisible()

    // Another member reads it, and can change neither.
    await readAs(page, 'susanwilliams', new URL(address).pathname)
    await expect(content(page).getByText('Count me out.')).toBeVisible()
    await expect(content(page).getByRole('button', { name: 'Delete' })).toHaveCount(0)
    await expect(content(page).getByRole('link', { name: 'Edit' })).toHaveCount(0)
    // And a visitor can't read it at all.
    await readAs(page, 'visitor', new URL(address).pathname)
    await expect(heading(page, 'Page not found')).toBeVisible()

    await readAs(page, 'chrishall', new URL(address).pathname)
    const removes = content(page).getByRole('button', { name: 'Delete', exact: true })
    await until(async () => {
      if ((await removes.count()) > 1) await removes.last().click()
      await expect(content(page).getByText('Count me out.')).toHaveCount(0, { timeout: 1000 })
    })
    await content(page).getByRole('link', { name: 'Edit', exact: true }).click()
    await expect(page.getByLabel('Text')).toHaveValue('One book <b>a month</b>.')
    await page.getByLabel('Title').fill('Smoke: a writing club')
    await content(page).getByRole('button', { name: 'Save' }).click()
    await expect(heading(page, 'Smoke: a writing club')).toBeVisible()
    await removes.click()
    await content(page).getByRole('button', { name: 'Delete the topic' }).click()
    await expect(page).toHaveURL(/\/all-topics$/)
    await expect(heading(page, /^Topics/)).toBeVisible()
    await expect(content(page).getByText('Smoke: a writing club')).toHaveCount(0)
  })

  test('an event', WRITES, async ({ page }) => {
    await readAs(page, 'susanwilliams')
    await menu(page).getByRole('link', { name: 'Plan an event' }).click()
    await page.getByLabel('Title').fill('Smoke: a bake sale')
    await page.getByLabel('Starts').fill('2027-02-03T10:00')
    await page.getByLabel('Ends').fill('2027-02-03T09:00')
    await page.getByLabel('Place').fill('School hall')
    await page.getByLabel('Text').fill('Cakes from every class.')
    await page.getByLabel('Who can read it').selectOption({ label: 'Public' })
    await content(page).getByRole('button', { name: 'Publish' }).click()
    await expect(page.getByText('It ends before it starts.')).toBeVisible()
    await page.getByLabel('Ends').fill('2027-02-03T12:00')
    await content(page).getByRole('button', { name: 'Publish' }).click()
    await expect(heading(page, 'Smoke: a bake sale')).toBeVisible()
    // A phone has its own line for these, which is hidden here.
    const shown = (text) => content(page).getByText(text).filter({ visible: true })
    await expect(shown('Wednesday 3 February 2027')).toBeVisible()
    await expect(shown('10:00 to 12:00')).toBeVisible()
    await expect(content(page).getByText('Everyone can read this event')).toBeVisible()
    await menu(page).getByRole('link', { name: 'Events' }).click()
    await content(page).getByRole('link', { name: 'Smoke: a bake sale' }).click()
    await expect(overHeading(page, 'Smoke: a bake sale')).toBeVisible()
    await over(page).getByRole('button', { name: 'Delete', exact: true }).click()
    await over(page).getByRole('button', { name: 'Delete the event' }).click()
    await expect(page).toHaveURL(/\/community-events$/)
    await expect(heading(page, /^Events/)).toBeVisible()
    await expect(content(page).getByText('Smoke: a bake sale')).toHaveCount(0)
  })
})

// What is in the layout, beside the page, and stays while the pages change.
test.describe('smoke: what stays', () => {
  const TOPIC = 'Dialog about the next event'
  const stays = (page, name) => page.getByRole('region', { name })
  const said = (page) => page.getByRole('status').filter({ hasText: /Comment|Topic/ })
  const go = async (page, name) => {
    await menu(page).getByRole('link', { name, exact: true }).click()
    await expect(heading(page, new RegExp(`^${name}`))).toBeVisible()
  }
  /** Opens the list of topics as Chris, and keeps one open from there. */
  const keep = async (page) => {
    await readAs(page, 'chrishall', '/all-topics')
    await until(async () => {
      await content(page)
        .getByRole('button', { name: `Keep open: ${TOPIC}` })
        .click()
      await expect(stays(page, TOPIC)).toBeVisible({ timeout: 1000 })
    })
    await expect(stays(page, TOPIC).getByText('I think we should do some event')).toBeVisible()
  }

  test('a topic kept open, with what was typed in it', WRITES, async ({ page }) => {
    await keep(page)
    const box = stays(page, TOPIC).getByRole('textbox', { name: 'Your comment' })
    await box.fill('Smoke: half a comment')
    await go(page, 'Groups')
    await expect(box).toHaveValue('Smoke: half a comment')
    // It folds, and what is in it can't be reached.
    const fold = stays(page, TOPIC).getByRole('button', { name: TOPIC })
    await fold.click()
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expect(box).toBeHidden()
    await go(page, 'Events')
    await expect(box).toBeHidden()
    await fold.click()
    await expect(box).toHaveValue('Smoke: half a comment')
    // On the topic's own page it folds, so that it does not show twice.
    await stays(page, TOPIC).getByRole('link', { name: 'Open as a page' }).click()
    await expect(heading(page, TOPIC)).toBeVisible()
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await go(page, 'Topics')
    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    await stays(page, TOPIC).getByRole('button', { name: 'Close' }).click()
    await expect(stays(page, TOPIC)).toHaveCount(0)
  })

  test('a comment that is sent, and taken back', WRITES, async ({ page }) => {
    await keep(page)
    const box = stays(page, TOPIC).getByRole('textbox', { name: 'Your comment' })
    await box.fill('Smoke: sent too soon')
    await box.press('Enter')
    await expect(said(page)).toContainText('Comment sent to Drupal')
    await expect(stays(page, TOPIC).getByText('Smoke: sent too soon')).toBeInViewport()
    await go(page, 'Members')
    await said(page).getByRole('button', { name: 'Undo' }).click()
    await expect(said(page)).toContainText('Comment deleted')
    await expect(box).toHaveValue('Smoke: sent too soon')
    await page.goto('/node/3')
    await expect(heading(page, '5 comments', 2)).toBeVisible()
  })

  test('a comment Drupal refuses, on a page the reader has left', WRITES, async ({ page }) => {
    await keep(page)
    const refuse = async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      await new Promise((resolve) => setTimeout(resolve, 1500))
      const errors = [{ detail: 'field_comment_body: Not today.' }]
      return route.fulfill({
        status: 422,
        contentType: 'application/vnd.api+json',
        body: JSON.stringify({ errors }),
      })
    }
    await page.route('**/jsonapi/comment/comment', refuse)
    const box = stays(page, TOPIC).getByRole('textbox', { name: 'Your comment' })
    await box.fill('Smoke: try me twice')
    await stays(page, TOPIC).getByRole('button', { name: 'Send' }).click()
    await expect(stays(page, TOPIC).getByText('Sending')).toBeVisible()
    await go(page, 'Groups')
    await expect(said(page)).toContainText('Comment not sent. Not today.')
    await expect(box).toHaveValue('Smoke: try me twice')
    await page.unroute('**/jsonapi/comment/comment')
    await said(page).getByRole('button', { name: 'Try again' }).click()
    await expect(said(page)).toContainText('Comment sent to Drupal')
    await expect(box).toHaveValue('')
    await said(page).getByRole('button', { name: 'Undo' }).click()
    await expect(said(page)).toContainText('Comment deleted')
  })

  test('a topic that is being written', WRITES, async ({ page }) => {
    await readAs(page, 'chrishall', '/all-topics')
    await until(async () => {
      if (!(await page.getByLabel('Title').isVisible()))
        await menu(page).getByRole('link', { name: 'Write a topic' }).click()
      await expect(page.getByLabel('Title')).toBeFocused({ timeout: 1000 })
    })
    await expect(page).toHaveURL(/\/all-topics$/)
    await page.getByLabel('Title').fill('Smoke: ideas for spring')
    await page.getByLabel('Text').fill('A picnic.')
    await page.getByLabel('Kind', { exact: true }).selectOption({ label: 'Dialog' })
    await page.getByRole('button', { name: 'Draft: Smoke: ideas for spring' }).click()
    await go(page, 'Events')
    await go(page, 'Topics')
    await page.getByRole('button', { name: 'Draft: Smoke: ideas for spring' }).click()
    await expect(page.getByLabel('Text')).toHaveValue('A picnic.')
    await page.getByRole('button', { name: 'Create topic' }).click()
    await expect(said(page)).toContainText('Topic created')
    await expect(content(page).getByRole('link', { name: 'Smoke: ideas for spring' })).toBeVisible()
    await said(page).getByRole('link', { name: 'View' }).click()
    await expect(heading(page, 'Smoke: ideas for spring')).toBeVisible()
    await content(page).getByRole('button', { name: 'Delete', exact: true }).click()
    await content(page).getByRole('button', { name: 'Delete the topic' }).click()
    await expect(page).toHaveURL(/\/all-topics$/)
  })

  test('the search, by keyboard and as the reader', async ({ page }) => {
    const find = page.getByRole('dialog', { name: 'Find anything' })
    const search = async (words) => {
      await until(async () => {
        if (!(await find.isVisible())) await page.keyboard.press('/')
        await expect(find).toBeVisible({ timeout: 500 })
      })
      await page.keyboard.type(words)
    }
    await readAs(page, 'susanwilliams', '/all-groups')
    await search('spring')
    await expect(find.getByRole('link', { name: /Charity Run Springfield/ })).toBeVisible()
    await expect(find.getByRole('link', { name: /Local School Group/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(find).toBeHidden()
    await search('financial')
    await expect(find.getByRole('link', { name: /Financial update/ })).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(heading(page, COMMITTEE.event.title)).toBeVisible()
    await expect(find).toBeHidden()

    // The same words find Chris nothing.
    await readAs(page, 'chrishall', '/all-groups')
    await search('financial')
    await expect(find).toContainText('Chris can read nothing called “financial”.')
  })

  test('nothing, for another reader', WRITES, async ({ page }) => {
    await readAs(page, 'susanwilliams', '/community-events')
    const name = COMMITTEE.event.title
    await until(async () => {
      await content(page)
        .getByRole('button', { name: `Keep open: ${name}` })
        .click()
      await expect(stays(page, name)).toBeVisible({ timeout: 1000 })
    })
    await stays(page, name).getByRole('textbox', { name: 'Your comment' }).fill('Smoke: secret')
    await menu(page).getByRole('link', { name: 'Write a topic' }).click()
    await page.getByLabel('Title').fill('Smoke: secret plan')
    await page
      .getByRole('group', { name: 'Reading as' })
      .getByRole('button', { name: 'Visitor' })
      .click()
    await expect(menu(page).getByRole('link', { name: 'Log in' })).toBeVisible()
    await expect(stays(page, name)).toHaveCount(0)
    const left = await page.evaluate(() => {
      const seen = new WeakSet()
      const once = (key, value) => {
        if (!value || typeof value !== 'object') return value
        if (seen.has(value)) return undefined
        seen.add(value)
        return value
      }
      return [
        document.documentElement.outerHTML,
        JSON.stringify(window.$nuxt.$store.state, once),
        JSON.stringify({ ...localStorage, ...sessionStorage }),
      ].join()
    })
    expect(left).not.toContain(name)
    expect(left).not.toContain('Smoke: secret')
    // A visitor can keep a topic open too, and has no box to write in.
    await content(page)
      .getByRole('button', { name: /^Keep open/ })
      .first()
      .click()
    const kept = page.getByRole('region').filter({ hasText: 'to comment' })
    await expect(kept).toBeVisible()
    await expect(kept.getByRole('textbox')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Write a topic' })).toHaveCount(0)
  })

  test('on a phone, behind one button over the menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await keep(page)
    const bottom = async (part) => {
      const { height, y } = await part.boundingBox()
      return y + height
    }
    const { y: top } = await menu(page).getByRole('link', { name: 'Events' }).boundingBox()
    expect(await bottom(stays(page, TOPIC))).toBeLessThanOrEqual(top + 1)
    await stays(page, TOPIC).getByRole('button', { name: TOPIC }).click()
    const button = page.getByRole('button', { name: '1 open' })
    await expect(button).toBeFocused()
    expect(await bottom(button)).toBeLessThanOrEqual(top)
    await go(page, 'Groups')
    await button.click()
    await expect(stays(page, TOPIC)).toBeVisible()
  })

  test('on a phone, one at a time, with both behind the button', WRITES, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await keep(page)
    await stays(page, TOPIC).getByRole('button', { name: TOPIC }).click()
    await go(page, 'Topics')
    await content(page).getByRole('link', { name: 'Write a topic' }).click()
    const title = page.getByLabel('Title', { exact: true })
    await title.fill('Ideas for spring')
    await page.getByRole('button', { name: /^Draft/ }).click()
    await expect(title).toBeHidden()

    await page.getByRole('button', { name: '2 open' }).click()
    await expect(page.getByRole('button', { name: TOPIC, exact: true })).toBeInViewport()
    await page.getByRole('button', { name: /^Draft/ }).click()
    await expect(title).toHaveValue('Ideas for spring')
    await expect(page.getByRole('button', { name: '1 open' })).toBeHidden()
  })
})

test.describe('smoke: the pages', () => {
  test.beforeEach(({ page }) => readAs(page, 'chrishall'))

  test('the server sends a page with its components in it', async ({ page }) => {
    // The markup as the server sent it: what a reader with scripts off gets.
    const response = await page.request.get('/node/3')
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<html[^>]*\slang="en"/)
    expect(html).toMatch(/<h1[^>]*>\s*Dialog about the next event\s*</)
    expect(html).toMatch(/<a[^>]*href="\/group\/\d+"[^>]*>\s*Board of School Topic Group/)
  })

  test("the server sends no component's data as an attribute", async ({ page }) => {
    for (const path of ['/', '/group/1', '/all-topics']) {
      const html = await (await page.request.get(path)).text()
      expect(html).not.toMatch(/<\w+[^>]*\s(?:comments|belongs|results|display)=/)
    }
  })

  test('a topic has its comments, with a reply under what it answers', async ({ page }) => {
    await menu(page).getByRole('link', { name: 'Topics' }).click()
    // It opens over the list, at its own address, and is the whole page there.
    await content(page).getByRole('link', { name: 'Dialog about the next event' }).click()
    await expect(overHeading(page, 'Dialog about the next event')).toBeVisible()
    await expect(page).toHaveURL(/\/node\/3$/)
    await page.reload()
    await expect(over(page)).toHaveCount(0)
    await expect(heading(page, 'Dialog about the next event')).toBeVisible()
    await expect(
      content(page)
        .getByText(/^\d+ December 20\d\d$/)
        .first()
    ).toBeVisible()
    await expect(heading(page, '5 comments', 2)).toBeVisible()
    const said = content(page).getByText('I think we should do some event')
    const reply = content(page).getByText('I think you are right on this one')
    expect((await reply.boundingBox()).x).toBeGreaterThan((await said.boundingBox()).x)
    await expect(heading(page, 'More from this group', 2)).toBeVisible()
  })

  test('a group has a stream, topics, events and members', async ({ page }) => {
    await menu(page).getByRole('link', { name: 'Groups' }).click()
    await expect(page).toHaveURL(/\/all-groups$/)
    await expect(heading(page, /^Groups/)).toBeVisible()
    await content(page)
      .getByRole('link', { name: 'Official Group Educational Assistance Association', exact: true })
      .click()
    await expect(heading(page, 'Official Group Educational Assistance Association')).toBeVisible()
    await expect(content(page).getByText('You are a member')).toBeVisible()
    const tab = (name) =>
      page.getByRole('navigation', { name: 'In this group' }).getByRole('link', { name })
    await tab(/^Topics/).click()
    await expect(page).toHaveURL(/\/group\/1\/topics$/)
    await expect(content(page).getByRole('link', { name: 'FAQs about Open Social' })).toBeVisible()
    await tab(/^Events/).click()
    await expect(
      content(page).getByRole('link', { name: 'First National EAA Conference' })
    ).toBeVisible()
    await tab(/^Members/).click()
    await content(page).getByRole('link', { name: 'Alison Hendrix' }).first().click()
    await expect(page).toHaveURL(/\/user\/\d+$/)
    await expect(heading(page, 'Alison Hendrix')).toBeVisible()
  })

  test('the members are listed, and a visitor is told they are not', async ({ page }) => {
    await menu(page).getByRole('link', { name: 'Members' }).click()
    await expect(heading(page, /^Members/)).toBeVisible()
    await expect(content(page).getByRole('link', { name: 'Susan Williams' })).toBeVisible()
    await readAs(page, 'visitor', '/all-groups')
    await expect(heading(page, /^Groups/)).toBeVisible()
    await expect(content(page).getByRole('link', { name: 'Log in' })).toBeVisible()
  })

  test('nothing offers what Drupal refuses', async ({ page }) => {
    for (const path of ['/', '/group/1', '/node/12', '/node/3']) {
      await page.goto(path)
      await expect(content(page).getByRole('heading').first()).toBeVisible()
      await expect(
        page.getByRole('button', { name: /like|join(?! as a guest)|enrol|leave|post|follow/i })
      ).toHaveCount(0)
    }
  })

  test('a path Drupal does not know is a page that says so', async ({ page }) => {
    const response = await page.goto('/no-such-page')
    expect(response.status()).toBe(404)
    await expect(page).toHaveTitle(/Page not found/)
    await expect(heading(page, 'Page not found')).toBeVisible()
  })

  test('the first key press skips the menu', async ({ page }) => {
    await page.goto('/all-topics')
    const skip = page.getByRole('link', { name: 'Skip to main content' })
    await skip.focus()
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(content(page)).toBeFocused()
  })

  for (const width of [390, 820, 1440])
    test(`no page is wider than a window of ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      for (const path of [
        '/',
        '/group/1',
        '/all-groups',
        '/node/3',
        '/node/12',
        '/node/add/event',
      ]) {
        await page.goto(path)
        await expect(content(page).getByRole('heading').first()).toBeVisible()
        const over = () => document.documentElement.scrollWidth - window.innerWidth
        expect(await page.evaluate(over), path).toBeLessThanOrEqual(0)
      }
    })

  test('a phone has the menu along the bottom', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/all-topics')
    const link = menu(page).getByRole('link', { name: 'Events' })
    await expect(link).toBeInViewport()
    expect((await link.boundingBox()).y).toBeGreaterThan(700)
    await link.click()
    await expect(heading(page, /^Events/)).toBeVisible()
  })
})

// What the Druxt examples share: the bar over the site, the notes in its pages,
// the code behind each part, and "Try it".
test.describe('smoke: the example tools', () => {
  const NOTE = 'A visitor reads the public content.'

  test('one button hides the notes on every page', async ({ page }) => {
    await page.goto('/')
    await expect(panel(page, NOTE)).toBeVisible()
    await press(bar(page).getByRole('button', { name: 'Notes' }), 'aria-pressed', 'false')
    await expect(panel(page, NOTE)).toBeHidden()
    await page.reload()
    await expect(content(page).getByText('log in to your community')).toBeVisible()
    await expect(panel(page, NOTE)).toBeHidden()
  })

  // The note was all that kept a list off the bar above it.
  for (const [path, name, first] of [
    ['/all-topics', 'Kinds of topic', (page) => content(page).getByRole('article')],
    ['/community-events', 'Months', (page) => content(page).getByRole('heading', { level: 2 })],
  ]) {
    test(`the list on ${path} keeps its distance with the notes off`, async ({ page }) => {
      await readAs(page, 'chrishall', path)
      await press(bar(page).getByRole('button', { name: 'Notes' }), 'aria-pressed', 'false')
      const filter = await content(page)
        .getByRole('navigation', { name, exact: true })
        .boundingBox()
      const list = await first(page).first().boundingBox()
      expect(list.y - (filter.y + filter.height)).toBeGreaterThanOrEqual(16)
    })
  }

  test('a note folds out what Drupal answers', async ({ page }) => {
    await page.goto('/')
    const raw = panel(page, NOTE).getByRole('button', { name: 'Raw JSON:API' })
    await press(raw, 'aria-expanded', 'true')
    await expect(panel(page, NOTE)).toContainText('/jsonapi/post/post')
    await expect(panel(page, NOTE)).toContainText('200 OK')
  })

  test('the components have names, and show the code that drew them', async ({ page }) => {
    await readAs(page, 'chrishall', '/node/3')
    await press(bar(page).getByRole('button', { name: 'Components' }), 'aria-pressed', 'true')
    const part = page
      .getByRole('navigation', { name: 'Components on this page' })
      .getByRole('button', { name: 'Show the code of DruxtEntity', exact: true })
      .first()
    await part.focus()
    await page.keyboard.press('Enter')
    await expect(panel(page, 'DruxtEntity')).toContainText('components/druxt/entity/node/Topic.vue')
  })

  test('"Try it" opens a step, and shows its file', async ({ page }) => {
    await page.goto('/')
    const steps = panel(page, 'Try it')
    await expect(steps).toBeHidden()
    await press(bar(page).getByRole('button', { name: 'Try it' }), 'aria-expanded', 'true')
    await steps.getByRole('button', { name: GUIDE[1].title }).click()
    await steps.getByRole('button', { name: 'Show the code' }).click()
    await expect(panel(page, 'default.vue')).toContainText('<Nuxt />')
  })

  test('a phone chooses the reader in the menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.goto('/')
    const susan = bar(page).getByRole('button', { name: /^Board member.*Susan Williams/ })
    await until(async () => {
      if (!(await susan.isVisible())) await bar(page).getByLabel('Menu').click()
      await expect(susan).toBeVisible({ timeout: 500 })
    })
    await susan.click()
    await expect(content(page)).toContainText('Drupal decides what Susan reads.')
  })
})
