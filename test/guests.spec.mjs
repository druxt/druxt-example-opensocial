import { expect, test } from '@playwright/test'

// What a guest sees and does, on a site whose Drupal makes guests. The mock has
// none, so every test here is skipped on the site that Playwright starts on it.
// A site that is up already has to make them, and its Drupal is written in:
//
//   PROXIES=1 DRUXT_BASE_URL=http://127.0.0.1:8888 npm run dev
//   SMOKE_BASE_URL=http://localhost:3000 npm test --prefix test -- guests
//
// What each reader can find of another space is asked of Drupal itself, in
// drupal/tests.

// Drupal lets one address make ten guests in an hour, so each test has its own.
// The site believes it with PROXIES=1, as on its host.
const part = () => Math.floor(Math.random() * 65536).toString(16)
const anAddress = () => `2001:db8:${part()}:${part()}::1`
test.use({
  viewport: { width: 1440, height: 900 },
  // eslint-disable-next-line no-empty-pattern -- Playwright asks for one.
  extraHTTPHeaders: async ({}, use) => use({ 'x-forwarded-for': anAddress() }),
})

const content = (page) => page.getByRole('main')
const heading = (page, name, level = 1) =>
  content(page).getByRole('heading', { level, name, exact: true })
const space = (page) => page.getByRole('region', { name: 'Your space' })
const joinButton = (page) => content(page).getByRole('button', { name: /^Join as a guest/ })

/** Tries until a button does what it should: it is there before Nuxt can hear it. */
const until = (does) => expect(does).toPass({ timeout: 20000 })

/** Joins from the home page, and gives the guest's name and invite. */
const join = async (page) => {
  await page.goto('/')
  await joinButton(page).click()
  await expect(space(page)).toBeVisible()
  const link = space(page).getByRole('textbox', { name: 'Your invite link' })
  await expect(link).toHaveValue(/^http.+\/join#.+/)
  const title = await space(page)
    .getByRole('heading', { name: /^You are / })
    .innerText()
  return { invite: await link.inputValue(), name: title.replace('You are ', '') }
}

/** Writes a topic, and leaves the page on it. */
const writeTopic = async (page, title, body) => {
  await page.goto('/node/add/topic')
  await until(async () => {
    await page.getByRole('textbox', { name: 'Title' }).fill(title)
    await page.getByRole('combobox', { name: 'Kind' }).selectOption({ index: 1 }, { timeout: 500 })
  })
  await page.getByRole('textbox', { name: 'Text' }).fill(body)
  await page.getByRole('button', { name: 'Publish' }).click()
}

// Nuxt's loading page answers 200 to everything until the site is built.
test.beforeAll('the site is up', async ({ request }) => {
  test.setTimeout(300000)
  await expect
    .poll(async () => (await request.get('/')).text(), { timeout: 290000 })
    .toMatch(/<title[^>]*>Home \| Open Social/)
})

test.beforeEach(async ({ request }) => {
  test.skip(!process.env.SMOKE_BASE_URL && !process.env.DRUXT_BASE_URL, 'The mock has no guests')
  expect((await request.get('/join')).status(), 'The Drupal of this site makes guests').toBe(200)
})

test.describe('guests', () => {
  test('a visitor joins with one press, writes, and leaves', async ({ page }) => {
    const { name } = await join(page)
    expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/)
    await expect(space(page)).toContainText('Only people with your invite link see what you write')
    await expect(space(page)).toContainText('It all goes at the daily reset')

    await writeTopic(page, 'Guests: tea on Sunday', 'Bring a cup.')
    await expect(heading(page, 'Guests: tea on Sunday')).toBeVisible()
    await page.getByRole('textbox', { name: 'Your comment' }).fill('I bring the kettle.')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(heading(page, '1 comment', 2)).toBeVisible()
    const path = new URL(page.url()).pathname

    await page.goto('/')
    await space(page).getByRole('link', { name: 'Leave' }).click()
    await expect(joinButton(page)).toBeVisible()
    await expect(content(page)).not.toContainText('Guests: tea on Sunday')
    expect((await page.goto(path)).status()).toBe(404)
  })

  test('an invite brings somebody else in, once they press', async ({ browser, page }) => {
    const { invite, name } = await join(page)
    await writeTopic(page, 'Guests: a walk', 'Who is in?')
    await expect(heading(page, 'Guests: a walk')).toBeVisible()
    const path = new URL(page.url()).pathname

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const friend = await context.newPage()
    const asked = []
    friend.on('request', (request) => asked.push(request.url()))
    await friend.goto(invite)
    await expect(heading(friend, 'You are invited')).toBeVisible()
    // Opening the link signs nobody in, and tells no server the invite.
    const signedIn = async () => (await context.cookies()).some(({ name }) => /SESS/.test(name))
    expect(await signedIn()).toBe(false)
    expect(asked.filter((url) => url.includes(invite.split('#')[1]))).toEqual([])

    await joinButton(friend).click()
    await expect(space(friend)).toContainText('One other guest is in your space')
    expect(await signedIn()).toBe(true)
    await friend.goto(path)
    await expect(heading(friend, 'Guests: a walk')).toBeVisible()
    await expect(content(friend)).toContainText(name)
    await friend.getByRole('textbox', { name: 'Your comment' }).fill('Me!')
    await friend.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(heading(friend, '1 comment', 2)).toBeVisible()

    await page.reload()
    await expect(content(page)).toContainText('Me!')

    // The invite is no way for one of them to join again.
    await friend.goto(invite)
    await friend.reload()
    await expect(content(friend)).toContainText('You are in this space already')
    await context.close()
  })

  test('nobody else sees it, on the same site at the same time', async ({ browser, page }) => {
    await join(page)
    await writeTopic(page, 'Guests: a secret', 'Quiet.')
    await expect(heading(page, 'Guests: a secret')).toBeVisible()
    const path = new URL(page.url()).pathname
    const context = await browser.newContext()
    const other = await context.newPage()
    for (const reader of ['visitor', 'chrishall', 'susanwilliams', 'benflorez']) {
      await other.goto(`/?reader=${reader}`)
      await expect(content(other)).not.toContainText('Guests: a secret')
      expect((await other.goto(path)).status(), reader).toBe(404)
    }
    await join(other)
    await expect(content(other)).not.toContainText('Guests: a secret')
    expect((await other.goto(path)).status()).toBe(404)
    await context.close()
  })

  test('what Drupal refuses is said at the box, and the words stay', async ({ page }) => {
    await join(page)
    await writeTopic(page, 'See www.example.com', 'Buy at example.org')
    const title = page.getByRole('textbox', { name: 'Title' })
    await expect(title).toHaveAccessibleDescription(/Leave out links/)
    await expect(title).toHaveValue('See www.example.com')
    const body = page.getByRole('textbox', { name: 'Text' })
    await expect(body).toHaveAccessibleDescription(/Leave out links/)
    await expect(body).toHaveValue('Buy at example.org')

    await page.goto('/node/3')
    const box = page.getByRole('textbox', { name: 'Your comment' })
    await box.fill('What a load of sh1t')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(content(page).getByText('Choose other words.')).toBeVisible()
    await expect(box).toHaveValue('What a load of sh1t')
    await expect(heading(page, '5 comments', 2)).toBeVisible()
  })

  test('a post is in the stream at once, and can be deleted', async ({ page }) => {
    await join(page)
    const box = page.getByRole('textbox', { name: 'Write a post' })
    const send = page.getByRole('button', { name: 'Post', exact: true })
    await until(async () => {
      await send.click()
      await expect(box).toHaveAccessibleDescription(/Write some text/, { timeout: 500 })
    })
    await box.fill('Look at www.example.com')
    await send.click()
    await expect(box).toHaveAccessibleDescription(/Leave out links/)
    await expect(box).toHaveValue('Look at www.example.com')

    await box.fill('Guests: the kettle is on')
    await send.click()
    const post = page.getByRole('article').filter({ hasText: 'Guests: the kettle is on' })
    await expect(post).toBeVisible()
    await expect(post).toContainText('Your space')
    await expect(box).toHaveValue('')
    await page.reload()
    await expect(post).toBeVisible()

    await until(async () => {
      if (await post.isVisible())
        await post.getByRole('button', { name: 'Delete this post' }).click({ timeout: 1000 })
      await expect(post).toHaveCount(0, { timeout: 3000 })
    })
    await expect(page.getByRole('status')).toContainText('Post deleted')
  })

  test('what is typed while a post is on its way stays in the box', async ({ page }) => {
    await join(page)
    const box = page.getByRole('textbox', { name: 'Write a post' })
    const post = page.getByRole('button', { name: 'Post', exact: true })
    await until(async () => {
      await post.click()
      await expect(box).toHaveAccessibleDescription(/Write some text/, { timeout: 500 })
    })
    let answer
    const held = new Promise((resolve) => (answer = resolve))
    await page.route('**/jsonapi/post/post', async (route) => {
      if (route.request().method() === 'POST') await held
      await route.continue()
    })
    await box.fill('Guests: the first')
    const sent = page.waitForRequest((request) => /post\/post$/.test(request.url()))
    await post.click()
    await sent
    await box.fill('Guests: the second')
    answer()
    await expect(page.getByRole('status')).toContainText('Posted')
    await expect(box).toHaveValue('Guests: the second')
    // And one that nobody added to leaves the box empty.
    await post.click()
    await expect(content(page)).toContainText('Guests: the second')
    await expect(box).toHaveValue('')
  })

  test('a like is there for the space, and for nobody else', async ({ browser, page }) => {
    const { invite } = await join(page)
    const like = (one) => one.getByRole('button', { name: /^Like Open Social is still evolving/ })
    await page.goto('/node/8')
    await expect(like(page)).toHaveAccessibleName(/13 likes$/)
    await expect(like(page)).toHaveAttribute('aria-pressed', 'false')
    // The button changes at once, so wait for Drupal before the reload.
    const saved = page.waitForResponse((r) => r.url().includes('/guests/like') && r.ok())
    await until(async () => {
      await like(page).focus()
      if ((await like(page).getAttribute('aria-pressed')) === 'false')
        await page.keyboard.press('Enter')
      await expect(like(page)).toHaveAttribute('aria-pressed', 'true', { timeout: 500 })
    })
    await expect(like(page)).toHaveAccessibleName(/14 likes$/)
    await expect(like(page)).toBeFocused()
    await saved
    await page.reload()
    await expect(like(page)).toHaveAccessibleName(/14 likes$/)
    await expect(like(page)).toHaveAttribute('aria-pressed', 'true')

    const context = await browser.newContext()
    const other = await context.newPage()
    for (const reader of ['visitor', 'chrishall', 'benflorez']) {
      await other.goto(`/node/8?reader=${reader}`)
      await expect(heading(other, 'Open Social is still evolving')).toBeVisible()
      await expect(like(other)).toHaveCount(0)
    }
    await other.goto(invite)
    await joinButton(other).click()
    await expect(space(other)).toBeVisible()
    await other.goto('/node/8')
    await expect(like(other)).toHaveAccessibleName(/14 likes$/)
    await expect(like(other)).toHaveAttribute('aria-pressed', 'false')
    await context.close()
    // And one who has a space of their own.
    const third = await browser.newContext()
    const stranger = await third.newPage()
    await join(stranger)
    await stranger.goto('/node/8')
    await expect(like(stranger)).toHaveAccessibleName(/13 likes$/)
    await third.close()
  })

  test('a group is joined and left, and is the same for others', async ({ browser, page }) => {
    const { name } = await join(page)
    const button = page.getByRole('button', { name: /^(Join|Leave) this group$/ })
    const box = page.getByRole('textbox', { name: 'Write a post in this group' })
    const members = (one, count) =>
      one
        .getByRole('navigation', { name: 'In this group' })
        .getByRole('link', { name: `Members ${count}`, exact: true })

    // The board takes nobody by themselves.
    await page.goto('/group/5')
    await expect(heading(page, 'Springfield board committee')).toBeVisible()
    await expect(button).toHaveCount(0)

    await page.goto('/group/1')
    await expect(button).toHaveText(/Join/)
    await expect(box).toHaveCount(0)
    await until(async () => {
      if (await button.filter({ hasText: 'Join' }).isVisible()) {
        await button.focus()
        await page.keyboard.press('Enter')
      }
      await expect(button).toHaveText(/Leave/, { timeout: 3000 })
    })
    await expect(button).toBeFocused()
    await expect(members(page, 7)).toBeVisible()
    await expect(content(page)).toContainText('You are a member')
    await box.fill('Guests: hello, group')
    await page.getByRole('button', { name: 'Post', exact: true }).click()
    const post = (one) => one.getByRole('article').filter({ hasText: 'Guests: hello, group' })
    await expect(post(page)).toBeVisible()

    const context = await browser.newContext()
    const other = await context.newPage()
    for (const reader of ['chrishall', 'benflorez']) {
      await other.goto(`/group/1?reader=${reader}`)
      await expect(members(other, 6)).toBeVisible()
      await expect(content(other)).not.toContainText(name)
      await expect(post(other)).toHaveCount(0)
      await expect(other.getByRole('button', { name: /this group$/ })).toHaveCount(0)
      await other.goto('/')
      await expect(content(other)).not.toContainText('Guests: hello, group')
    }
    await context.close()

    await page.goto('/')
    await expect(page.getByRole('complementary', { name: 'You' })).toContainText('7 members')
    await expect(post(page)).toBeVisible()
    await page.goto('/group/1')
    await until(async () => {
      if (await button.filter({ hasText: 'Leave' }).isVisible()) await button.click()
      await expect(button).toHaveText(/Join/, { timeout: 3000 })
    })
    await expect(box).toHaveCount(0)
    await expect(content(page)).not.toContainText('You are a member')
  })

  test('all of it fits on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await join(page)
    for (const path of ['/', '/group/1', '/node/8']) {
      await page.goto(path)
      const wide = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(wide, path).toBeLessThanOrEqual(390)
    }
    // A finger needs room.
    for (const button of await page.getByRole('button', { name: /^Like / }).all())
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(24)
  })

  test('the demo’s own people are offered to join, and no form', async ({ page }) => {
    for (const reader of ['chrishall', 'susanwilliams', 'benflorez']) {
      await page.goto(`/?reader=${reader}`)
      await expect(joinButton(page)).toBeVisible()
      await page.goto('/node/3')
      await expect(joinButton(page)).toBeVisible()
      await expect(page.getByRole('textbox', { name: 'Your comment' })).toHaveCount(0)
      await page.goto('/node/add/topic')
      await expect(heading(page, 'Join as a guest')).toBeVisible()
    }
    // One who joins goes on to what they came for.
    await joinButton(page).click()
    await expect(page.getByRole('textbox', { name: 'Title' })).toBeVisible()
  })

  test('the page to log in on offers to join first', async ({ page }) => {
    await page.goto('/user/login')
    await joinButton(page).click()
    await expect(space(page)).toBeVisible()
  })

  test('the bar has the guest among the readers', async ({ page }) => {
    const bar = page.getByRole('navigation', { name: 'About this example' })
    await page.goto('/?reader=chrishall')
    const button = bar.getByRole('button', { name: /^Join as a guest/ })
    await until(async () => {
      if (await button.isVisible()) await button.click()
      await expect(space(page)).toBeVisible({ timeout: 5000 })
    })
    await expect(bar.getByRole('button', { name: /^Guest/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  })

  test('joining works with no JavaScript', async ({ baseURL, browser }) => {
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/')
    await joinButton(page).click()
    await expect(space(page)).toBeVisible()
    await context.close()
  })

  test('an invite is never taken for none, with no JavaScript', async ({
    baseURL,
    browser,
    page,
  }) => {
    const { invite } = await join(page)
    const context = await browser.newContext({ baseURL, javaScriptEnabled: false })
    const friend = await context.newPage()
    await friend.goto(invite)
    await expect(joinButton(friend)).toBeDisabled()
    await content(friend).getByRole('link', { name: 'join with a space of your own' }).click()
    await joinButton(friend).click()
    await expect(space(friend)).toContainText('You are the only guest in your space')
    await context.close()
  })

  test('another invite on the same page is the one that is taken', async ({ browser, page }) => {
    const { invite } = await join(page)
    const context = await browser.newContext()
    const friend = await context.newPage()
    await friend.goto(invite.replace(/#.*/, '#nobody'))
    await expect(joinButton(friend)).toBeEnabled()
    await friend.evaluate((hash) => (window.location.hash = hash), new URL(invite).hash)
    await expect(friend).toHaveURL(invite)
    await joinButton(friend).click()
    await expect(space(friend)).toContainText('One other guest is in your space')
    await context.close()
  })

  test('what somebody who joined since wrote is marked as the space’s', async ({
    browser,
    page,
  }) => {
    const { invite } = await join(page)
    const context = await browser.newContext()
    const friend = await context.newPage()
    await friend.goto(invite)
    await joinButton(friend).click()
    await expect(space(friend)).toBeVisible()
    await writeTopic(friend, 'Guests: a late one', 'Hello.')
    await expect(heading(friend, 'Guests: a late one')).toBeVisible()
    // The page has been open all along, and does not load again.
    await page.evaluate(() => (window.open_since = true))
    await page
      .getByRole('navigation', { name: 'Main', exact: true })
      .getByRole('link', { name: 'Topics' })
      .click()
    await expect(content(page)).toContainText('Guests: a late one')
    await expect(content(page).getByText('Your space', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => window.open_since)).toBe(true)
    await context.close()
  })

  test('an old invite says so, and leaves the reader as they were', async ({ page }) => {
    await page.goto('/join#nobody')
    await joinButton(page).click()
    await expect(content(page).getByRole('alert')).toContainText('This invite has ended')
    expect((await page.context().cookies()).some(({ name }) => /SESS/.test(name))).toBe(false)
  })
})
