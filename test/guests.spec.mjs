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
