import { test, expect } from '@playwright/test'

// Keep expectations independent of the route generator and the animation clock.
const paths = ['/', '/kelp/', '/choir/', '/nereid/', '/reply/', '/surface/']
const depths = ['008', '027', '132', '246', '318', '012']
const stories = ['The signal', 'The knock', 'The choir', 'The wreck', 'The reply', 'The return']

async function chapter(page, n) {
  await expect(page.locator('body')).toHaveAttribute('data-settled', String(n))
  await expect(page.locator('body')).toHaveAttribute('data-page', String(n))
  await expect(page).toHaveURL((url) => url.pathname === paths[n])
  await expect(page.locator('#readout strong')).toHaveText(depths[n])
  await expect(page.locator('.kicker em')).toHaveText('0' + (n + 1))
  await expect(page.locator('.gauge a[aria-current="page"]')).toHaveText(stories[n])
  await expect(page.locator('#copy p')).toBeVisible()
  await expect(page.locator('#log')).toHaveAttribute('href', '/logbook/#entry-' + (n + 1))
}

async function enter(page, n = 0, reduced = true) {
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' })
  const response = await page.goto(paths[n])
  expect(response.ok()).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
  await chapter(page, n)
}

test('all chapters have independently addressable HTML and server-rendered copy', async ({ request }) => {
  const intros = new Set()
  for (const [n, href] of paths.entries()) {
    const response = await request.get(href)
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toContain('<body data-page="' + n + '"')
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1]
    const text = main?.match(/<p>([^<]+)<\/p>/)?.[1]
    expect(text?.length).toBeGreaterThan(38)
    intros.add(text)
  }
  expect(intros.size).toBe(6)
})

test('the next arrow traverses the story, pauses for an answer and resets the voyage', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await enter(page)
  const next = page.locator('#next')
  const title = page.locator('#copy h1')
  for (let i = 1; i <= 4; i++) {
    await next.click()
    await chapter(page, i)
  }
  await expect(page.getByRole('button', { name: 'Knock back' })).toBeVisible()
  await next.click()
  await chapter(page, 4)
  await expect(title).toHaveText(/I know\s*that scar\./)
  await expect(page.locator('#signal')).toHaveAccessibleName('Transmitting')
  await next.click()
  await chapter(page, 5)
  await expect(page.getByRole('button', { name: 'Add a beat' })).toBeVisible()
  await next.click()
  await chapter(page, 0)
  await page.keyboard.press('5')
  await chapter(page, 4)
  await expect(page.getByRole('button', { name: 'Knock back' })).toBeVisible()
  expect(errors).toEqual([])
})

test('a full camera move changes depth before settling and preserves browser history', async ({ page }) => {
  await enter(page, 0, false)
  await page.locator('#next').click()
  await expect(page.locator('#readout strong')).toHaveText(/^(00[9]|01\d|02[0-6])$/)
  await chapter(page, 1)
  await page.goBack()
  await chapter(page, 0)
  await page.goForward()
  await chapter(page, 1)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
  await chapter(page, 1)
})

test('the depth rail and keyboard reach every route and the logo restarts', async ({ page }) => {
  await enter(page, 2)
  for (const n of [5, 1, 4, 2, 0, 3]) {
    await page.locator('.gauge a').nth(n).click()
    await chapter(page, n)
  }
  for (const [key, n] of [
    ['ArrowLeft', 2],
    ['ArrowDown', 3],
    ['PageUp', 2],
    ['ArrowUp', 1],
    ['ArrowRight', 2],
    ['PageDown', 3],
    ['End', 5],
    ['Home', 0],
    ['3', 2],
  ]) {
    await page.keyboard.press(key)
    await chapter(page, n)
  }
  await page.locator('.brand').click()
  await chapter(page, 0)
})

test('the chapter dialog contains focus, ignores global shortcuts and activates its links', async ({
  page,
}) => {
  await enter(page, 1)
  const menu = page.locator('#menu')
  const dialog = page.getByRole('dialog')
  await menu.focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(page.locator('#close')).toBeFocused()
  await page.keyboard.press('End')
  await page.keyboard.press('5')
  await chapter(page, 1)
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    await expect(page.locator('dialog :focus')).toHaveCount(1)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(menu).toBeFocused()
  await page.keyboard.press('m')
  await dialog.locator('nav a').nth(3).click()
  await expect(dialog).toBeHidden()
  await chapter(page, 3)
  await menu.click()
  await page.locator('#close').click()
  await expect(dialog).toBeHidden()
})

test('logbook opens at the matching record and the resume and chapter links return to sea', async ({
  page,
}) => {
  await enter(page, 3)
  await page.locator('#log').click()
  await expect(page).toHaveURL(/\/logbook\/#entry-4$/)
  await expect(page.locator('article')).toHaveCount(6)
  await expect(page.locator('#entry-4')).toBeInViewport()
  await expect(page.locator('#entry-4 p').nth(1)).toContainText(/crescent/i)
  for (let i = 0; i < 6; i++) {
    const article = page.locator('article').nth(i)
    await expect(article.locator('h2')).toHaveText(stories[i])
    await expect(article.locator('section a')).toHaveAttribute('href', paths[i])
    await expect(article.locator('.fig a')).toHaveAttribute('href', paths[i])
    await expect(article.locator('img')).toHaveAttribute('alt', /.{24}/)
  }
  await page.locator('#resume').click()
  await chapter(page, 3)
  await page.keyboard.press('l')
  await page.locator('#entry-2 section a').click()
  await chapter(page, 1)
  await page.locator('#menu').click()
  await page.locator('.book').click()
  await expect(page).toHaveURL(/\/logbook\/#entry-2$/)
  await page.locator('#entry-6 .fig a').click()
  await chapter(page, 5)
})

test('both choices change the ending, returning to the first beat clears the choice', async ({ page }) => {
  await enter(page, 4)
  await page.getByRole('button', { name: 'Knock back' }).click()
  await expect(page.locator('#copy p')).toContainText('cut free')
  await page.locator('#next').click()
  await chapter(page, 5)
  await page.getByRole('button', { name: 'Add a beat' }).click()
  await expect(page.locator('#copy h1')).toHaveText('Five.')
  await expect(page.locator('#copy p')).toContainText('answers with five')
  await expect(page.locator('#subtitle')).toHaveText('Transmitting')
  await expect(page.locator('#decisions a[href="/logbook/"]')).toBeVisible()
  await expect(page.locator('#decisions a[href="/echo/"]')).toBeVisible()
  await page.getByRole('button', { name: 'Choose again' }).click()
  await page.getByRole('button', { name: 'Just listen' }).click()
  await expect(page.locator('#copy h1')).toHaveText('I know.')
  await expect(page.locator('#copy p')).toContainText('old reply')
  await expect(page.locator('#subtitle')).toHaveText('Listening')
  await expect(page.locator('#subtitle')).toContainText('Reply')
  await expect(page.locator('#decisions a[href="/logbook/"]')).toBeVisible()
  await expect(page.locator('#decisions a[href="/echo/"]')).toBeVisible()
  await page.locator('#next').click()
  await page.keyboard.press('End')
  await chapter(page, 5)
  await expect(page.getByRole('button', { name: 'Add a beat' })).toBeVisible()
})

test('horizontal wheel movement is ignored, a vertical wheel burst advances one chapter', async ({
  page,
}) => {
  await enter(page, 1)
  await page.mouse.move(611, 358)
  await page.mouse.wheel(150, 2)
  await page.mouse.wheel(0, 13)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  await chapter(page, 1)
  await page.mouse.wheel(0, 126)
  await page.mouse.wheel(0, 88)
  await chapter(page, 2)
  // Allow the wheel gesture lockout to expire before reversing.
  await page.waitForTimeout(525)
  await page.mouse.wheel(0, -150)
  await chapter(page, 1)
})

test('a drag across the porthole does not transmit, a tap and Space do', async ({ page }) => {
  await enter(page, 2, false)
  const signal = page.locator('#signal')
  await page.mouse.move(294, 385)
  await page.mouse.down()
  await page.mouse.move(591, 379, { steps: 16 })
  await page.mouse.up()
  await expect(signal).toHaveAccessibleName('Send signal')
  await page.mouse.click(501, 328)
  await expect(signal).toHaveAccessibleName('Transmitting')
  await expect(signal).toHaveAccessibleName('Listening')
  await expect(signal).toHaveAccessibleName('Send signal')
  await page.keyboard.press('Space')
  await expect(signal).toHaveAccessibleName('Transmitting')
  await chapter(page, 2)
})

test('sound is opt-in, produces a waveform, responds to level changes and suspends on mute', async ({
  page,
}) => {
  await page.addInitScript(() => {
    // Meter the final Web Audio output, terminating only the test graph in silence.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (target, ...args) {
      const ctx = this.context
      if (target !== ctx.destination) return connect.call(this, target, ...args)
      const analyser = ctx.createAnalyser(),
        silence = ctx.createGain()
      silence.gain.value = 0
      connect.call(this, analyser)
      connect.call(analyser, silence)
      connect.call(silence, target)
      const samples = new Float32Array(analyser.fftSize)
      window.meter = {
        state: () => ctx.state,
        peak() {
          analyser.getFloatTimeDomainData(samples)
          let peak = 0
          for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
          return peak
        },
      }
      return target
    }
  })
  await enter(page)
  const sound = page.getByRole('button', { name: 'Sound', exact: true })
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  expect(await page.evaluate(() => !!window.meter)).toBe(false)
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#signal').click()
  await expect.poll(() => page.evaluate(() => window.meter.peak())).toBeGreaterThan(0.0005)
  await page.locator('#menu').click()
  await page.locator('#level').press('Home')
  await expect(page.locator('#level')).toHaveValue('0')
  await expect.poll(() => page.evaluate(() => window.meter.peak())).toBeLessThan(0.00001)
  await page.locator('#level').press('End')
  await expect.poll(() => page.evaluate(() => window.meter.peak())).toBeGreaterThan(0.0005)
  await page.locator('#close').click()
  await page.keyboard.press('s')
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(() => page.evaluate(() => window.meter.state())).toBe('suspended')
  await page.reload()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
  expect(await page.evaluate(() => !!window.meter)).toBe(false)
})

test.describe('screen and input preferences', () => {
  test.use({ deviceScaleFactor: 2, viewport: { width: 940, height: 690 } })
  test('motion, detail and level survive reload and change the renderer', async ({ page }) => {
    await enter(page, 1, false)
    await page.locator('#menu').click()
    await page.locator('#motion').selectOption('reduce')
    await expect(page.locator('html')).toHaveClass(/quiet/)
    await page.locator('#detail').selectOption('high')
    await expect(page.locator('#ocean')).toHaveJSProperty('width', 1880)
    await page.locator('#detail').selectOption('low')
    await expect(page.locator('#ocean')).toHaveJSProperty('width', 940)
    await page.locator('#level').press('End')
    await page.locator('#level').press('ArrowLeft')
    await page.reload()
    await chapter(page, 1)
    await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
    await expect(page.locator('html')).toHaveClass(/quiet/)
    await page.locator('#menu').click()
    await expect(page.locator('#motion')).toHaveValue('reduce')
    await expect(page.locator('#detail')).toHaveValue('low')
    await expect(page.locator('#level')).toHaveValue('99')
    await expect(page.locator('#ocean')).toHaveJSProperty('width', 940)
    await page.locator('#motion').selectOption('auto')
    await expect(page.locator('html')).not.toHaveClass(/quiet/)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveClass(/quiet/)
    await page.locator('#motion').selectOption('full')
    await expect(page.locator('html')).not.toHaveClass(/quiet/)
  })
})

test.describe('simulated touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  test('tap, chapter navigation, rotation and narrow choice layouts stay usable', async ({ page }) => {
    await enter(page, 2)
    await page.touchscreen.tap(115, 226)
    await expect(page.locator('#signal')).toHaveAccessibleName('Transmitting')
    await page.locator('#next').tap()
    await chapter(page, 3)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('#ocean')).toHaveJSProperty('width', 1477)
    await page.locator('#menu').tap()
    await page.locator('dialog nav a').nth(5).tap()
    await chapter(page, 5)
    await page.setViewportSize({ width: 320, height: 648 })
    await expect(page.locator('#ocean')).toHaveJSProperty('width', 560)
    for (const selector of [
      '.brand',
      '#sound',
      '#menu',
      '#copy p',
      '#next',
      '#signal',
      '#decisions button',
    ]) {
      const items = page.locator(selector)
      for (const item of await items.all()) await expect(item).toBeInViewport({ ratio: 0.98 })
    }
    await page.getByRole('button', { name: 'Just listen' }).tap()
    await expect(page.locator('#copy h1')).toHaveText('I know.')
    await page.getByRole('button', { name: 'Choose again' }).tap()
    await page.locator('#menu').tap()
    await page.locator('dialog nav a').nth(0).tap()
    await chapter(page, 0)
  })
  test('a vertical swipe navigates while a sideways drag stays in the current scene', async ({
    page,
    browserName,
  }) => {
    await enter(page, 2)
    const swipe = async (x1, y1, x2, y2) => {
      if (browserName === 'chromium') {
        const session = await page.context().newCDPSession(page)
        const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
        await send('touchStart', [{ x: x1, y: y1 }])
        await send('touchMove', [{ x: x2, y: y2 }])
        await send('touchEnd', [])
        await session.detach()
      } else {
        // WebKit exposes no multi-step touchscreen gesture in Playwright.
        // Send the matching pointer movement with a real pressed pointer.
        await page.mouse.move(x1, y1)
        await page.mouse.down()
        await page.mouse.move(x2, y2, { steps: 8 })
        await page.mouse.up()
      }
    }
    await swipe(75, 316, 287, 304)
    await chapter(page, 2)
    await expect(page.locator('#signal')).toHaveAccessibleName('Send signal')
    await swipe(143, 359, 144, 181)
    await chapter(page, 3)
  })
})
