import { test as base, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const test = base.extend({
  browserErrors: [
    async ({ page }, use) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('response', (response) => {
        if (response.status() >= 400) errors.push(response.status() + ' ' + response.url())
      })
      await use()
      expect(errors).toEqual([])
    },
    { auto: true },
  ],
})

const stage = (page) => page.locator('#stage')
const pressed = (page, id, active) =>
  expect(page.locator('#' + id)).toHaveAttribute('aria-pressed', String(active))

async function visit(page, url = '/') {
  await page.goto(url)
  await expect(page.locator('#loading')).toBeHidden()
  await expect(stage(page)).toBeVisible()
  await expect(page.locator('#name')).not.toBeEmpty()
}

async function specimen(page, index) {
  await expect(page.locator('#number')).toHaveText(String(index + 1).padStart(2, '0'))
  await expect(page.locator('#species [aria-current=true]')).toHaveCount(1)
  await expect(page.locator('#species button').nth(index)).toHaveAttribute('aria-current', 'true')
}

async function trail(page) {
  const { width, height } = page.viewportSize()
  await page.mouse.move(width * 0.31, height * 0.46)
  await page.mouse.down()
  await page.mouse.move(width * 0.66, height * 0.43, { steps: 14 })
  await page.mouse.up()
  await expect(page.locator('#echo')).toBeVisible()
}

const magnification = (page) => page.locator('#needle').evaluate((el) => parseFloat(el.style.bottom))

// Decode an actual exported file and check the middle of the image, where
// the specimen should be. A paper-only canvas with a title would fail.
async function savePrint(page, action) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()])
  expect(download.suggestedFilename()).toMatch(/\.png$/i)
  const png = await readFile(await download.path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(png.readUInt32BE(16)).toBeGreaterThanOrEqual(640)
  expect(png.readUInt32BE(20)).toBeGreaterThanOrEqual(480)
  const range = await page.evaluate(async (encoded) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + encoded
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 96, 96)
    const data = ctx.getImageData(22, 22, 52, 52).data
    let light = 0,
      dark = 255
    for (let i = 0; i < data.length; i += 4) {
      const value = (data[i] + data[i + 1] + data[i + 2]) / 3
      dark = Math.min(dark, value)
      light = Math.max(light, value)
    }
    return light - dark
  }, png.toString('base64'))
  expect(range).toBeGreaterThan(75)
}

// Tap the actual post-volume signal without letting automated sessions
// touch the user's speakers. All synthesis and context state are native.
async function meter(page) {
  await page.addInitScript(() => {
    window.audioContexts = []
    window.AudioContext = class MeteredAudioContext extends AudioContext {
      constructor(options) {
        super(options)
        this.tap = this.createAnalyser()
        const mute = this.createGain()
        mute.gain.value = 0
        this.tap.connect(mute)
        mute.connect(super.destination)
        window.audioContexts.push(this)
      }
      get destination() {
        return this.tap
      }
    }
  })
}

const signal = (page) =>
  page.evaluate(() => {
    const tap = window.audioContexts.at(-1).tap
    const samples = new Float32Array(tap.fftSize)
    tap.getFloatTimeDomainData(samples)
    return Math.max(...samples.map(Math.abs))
  })

test('audio waits for consent, the level changes live and muting closes the context', async ({ page }) => {
  await meter(page)
  await visit(page)
  await pressed(page, 'sound', false)
  expect(await page.evaluate(() => window.audioContexts.length)).toBe(0)
  await page.locator('#sound').click()
  await pressed(page, 'sound', true)
  await expect.poll(() => signal(page)).toBeGreaterThan(0.002)
  await page.locator('#menu').click()
  const slider = page.getByRole('slider', { name: 'Sound level' })
  await slider.press('Home')
  await expect(slider).toHaveValue('0')
  await expect.poll(() => signal(page)).toBeLessThan(0.0001)
  await slider.press('End')
  await expect(slider).toHaveValue('100')
  await expect.poll(() => signal(page)).toBeGreaterThan(0.002)
  await page.locator('#close').click()
  await stage(page).press('s')
  await pressed(page, 'sound', false)
  await expect.poll(() => page.evaluate(() => window.audioContexts.at(-1).state)).toBe('closed')
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await pressed(page, 'sound', false)
  expect(await page.evaluate(() => window.audioContexts.length)).toBe(0)
  await page.locator('#menu').click()
  await expect(slider).toHaveValue('100')
})

test('guide opens from keyboard, holds focus, explains play and restores focus', async ({ page }) => {
  await visit(page)
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  await menu.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Field guide' })
  await expect(dialog).toBeVisible()
  await expect(page.locator('#close')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('dialog :focus')).toHaveCount(1)
  await page.keyboard.press('ArrowRight')
  await specimen(page, 0)
  await dialog.locator('summary').click()
  await expect(page.locator('#clue')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(menu).toBeFocused()
  await stage(page).press('m')
  await expect(dialog).toBeVisible()
  await page.mouse.click(30, 120)
  await expect(dialog).toBeHidden()
})

test('downloaded prints contain an image via menu and keyboard', async ({ page }) => {
  await visit(page)
  await page.locator('#menu').click()
  await savePrint(page, () => page.locator('#capture').click())
  if (await page.locator('dialog').isVisible()) await page.locator('#close').click()
  await savePrint(page, () => stage(page).press('p'))
})

test('specimens can be reached from the rail, arrows, keyboard, guide, URL and history', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page)
  const buttons = page.locator('#species button')
  await expect(buttons).toHaveCount(4)
  await specimen(page, 0)
  const names = new Set([await page.locator('#name').textContent()])
  await buttons.nth(1).click()
  await specimen(page, 1)
  names.add(await page.locator('#name').textContent())
  const second = page.url()
  expect(new URL(second).hash.length).toBeGreaterThan(1)
  await page.locator('#next').click()
  await specimen(page, 2)
  names.add(await page.locator('#name').textContent())
  await page.goBack()
  await expect(page).toHaveURL(second)
  await specimen(page, 1)
  await page.goForward()
  await specimen(page, 2)
  await stage(page).press('ArrowRight')
  await specimen(page, 3)
  names.add(await page.locator('#name').textContent())
  expect(names.size).toBe(4)
  await stage(page).press('ArrowLeft')
  await specimen(page, 2)
  await page.locator('#prev').click()
  await specimen(page, 1)
  await page.locator('#menu').click()
  await page.locator('#collection button').nth(3).click()
  await expect(page.locator('dialog')).toBeHidden()
  await specimen(page, 3)
  await page.locator('#home').click()
  await specimen(page, 0)
  await visit(page, second)
  await specimen(page, 1)
  await page.reload()
  await specimen(page, 1)
})

test('button, keyboard and wheel zoom work and reset to a stable origin', async ({ page }) => {
  await visit(page)
  await page.locator('#plus').click()
  await expect.poll(() => magnification(page)).toBeGreaterThan(0)
  await page.locator('#minus').click()
  await expect.poll(() => magnification(page)).toBe(0)
  await stage(page).press('+')
  await expect.poll(() => magnification(page)).toBeGreaterThan(0)
  await stage(page).press('-')
  await expect.poll(() => magnification(page)).toBe(0)
  await page.mouse.move(360, 310)
  await page.mouse.wheel(0, -480)
  await expect.poll(() => magnification(page)).toBeGreaterThan(0)
  await stage(page).press('0')
  await expect.poll(() => magnification(page)).toBe(0)
})

test('mouse gesture, echo playback, reset and a new keyboard strike', async ({ page }) => {
  await visit(page)
  const echo = page.locator('#echo')
  await expect(echo).toBeHidden()
  await trail(page)
  await pressed(page, 'echo', false)
  await echo.click()
  await pressed(page, 'echo', true)
  await stage(page).press('e')
  await pressed(page, 'echo', false)
  await stage(page).press('e')
  await pressed(page, 'echo', true)
  await page.locator('#plus').click()
  await page.locator('#menu').click()
  await page.locator('#reset').click()
  await expect(page.locator('dialog')).toBeHidden()
  await expect(echo).toBeHidden()
  await expect.poll(() => magnification(page)).toBe(0)
  await stage(page).press('Space')
  await expect(echo).toBeVisible()
})

test.describe('high-density screen', () => {
  test.use({ viewport: { width: 960, height: 660 }, deviceScaleFactor: 2 })

  test('detail, motion and color toggles have visible effects and survive reload', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await visit(page)
    const html = page.locator('html')
    await expect(html).toHaveClass(/quiet/)
    await stage(page).press('d')
    await expect(html).toHaveClass(/dark/)
    await page.locator('#menu').click()
    await pressed(page, 'night', true)
    await page.locator('#night').click()
    await expect(html).not.toHaveClass(/dark/)
    await page.locator('#night').click()
    await page.locator('#stain').click()
    await pressed(page, 'stain', true)
    const quality = page.getByLabel('Detail', { exact: true })
    const motion = page.getByLabel('Motion', { exact: true })
    await quality.selectOption('Fine')
    await expect(stage(page)).toHaveJSProperty('width', 1920)
    await quality.selectOption('Eco')
    await expect(stage(page)).toHaveJSProperty('width', 960)
    await motion.selectOption('Full')
    await expect(html).not.toHaveClass(/quiet/)
    await motion.selectOption('Reduced')
    await expect(html).toHaveClass(/quiet/)
    await page.reload()
    await expect(page.locator('#loading')).toBeHidden()
    await expect(html).toHaveClass(/dark/)
    await page.locator('#menu').click()
    await pressed(page, 'stain', true)
    await pressed(page, 'night', true)
    await expect(quality).toHaveValue('Eco')
    await expect(motion).toHaveValue('Reduced')
    await quality.selectOption('Auto')
    await motion.selectOption('System')
    await page.locator('#close').click()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await expect(html).not.toHaveClass(/quiet/)
  })
})

async function checkHitTargets(page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const missed = []
        for (const button of document.querySelectorAll('main button')) {
          const r = button.getBoundingClientRect()
          if (!r.width || !r.height) continue
          const center = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          if (
            r.x < 0 ||
            r.y < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight ||
            !button.contains(center)
          ) {
            missed.push(button.id || button.getAttribute('aria-label'))
          }
        }
        return missed
      }),
    )
    .toEqual([])
}

async function spreadFingers(page) {
  const cdp = await page.context().newCDPSession(page)
  const touches = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const fingers = (r) => [
    { id: 1, x: 195 - r, y: 404 },
    { id: 2, x: 195 + r, y: 404 },
  ]
  try {
    await touches('touchStart', fingers(32))
    for (const distance of [43, 61, 86, 110]) await touches('touchMove', fingers(distance))
    await touches('touchEnd', [])
  } finally {
    await cdp.detach()
  }
}

test.describe('simulated phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })

  test('touch targets and stage survive rotation, with native two-finger input in Chromium', async ({
    page,
    browserName,
  }) => {
    await visit(page)
    await expect(page.locator('#tools')).toBeHidden()
    await checkHitTargets(page)
    await page.touchscreen.tap(123, 402)
    await expect(page.locator('#echo')).toBeVisible()
    await checkHitTargets(page)
    await page.locator('#echo').tap()
    await pressed(page, 'echo', true)
    if (browserName === 'chromium') {
      const recording = await savedEcho(page, 0)
      await spreadFingers(page)
      expect(await savedEcho(page, 0)).toEqual(recording)
      await pressed(page, 'echo', true)
      await expect.poll(() => magnification(page)).toBeGreaterThan(0)
    }
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.locator('#tools')).toBeVisible()
    await expect(stage(page)).toHaveCSS('width', '844px')
    await checkHitTargets(page)
    await page.locator('#next').tap()
    await specimen(page, 1)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(stage(page)).toHaveCSS('width', '390px')
    await page.locator('#menu').tap()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.locator('#close').tap()
    await expect(page.getByRole('dialog')).toBeHidden()
  })
})

const savedEcho = (page, id) => page.evaluate((i) => JSON.parse(localStorage.getItem('molt:echo:' + i)), id)

test('recordings survive refresh, stay local to a specimen and reset independently', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page)
  await trail(page)
  const first = await savedEcho(page, 0)
  expect(first.length).toBeGreaterThan(1)
  expect(first[0][0]).toBe(0)
  expect(first.at(-1)[0]).toBeLessThan(6)
  await stage(page).press('e')
  await pressed(page, 'echo', true)
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#echo')).toBeVisible()
  await pressed(page, 'echo', false)
  expect(await savedEcho(page, 0)).toEqual(first)
  await stage(page).press('2')
  await specimen(page, 1)
  await expect(page.locator('#echo')).toBeHidden()
  await trail(page)
  const second = await savedEcho(page, 1)
  expect(second.length).toBeGreaterThan(1)
  await page.goBack()
  await specimen(page, 0)
  await expect(page.locator('#echo')).toBeVisible()
  await page.locator('#menu').click()
  await page.locator('#reset').click()
  await expect(page.locator('#echo')).toBeHidden()
  expect(await savedEcho(page, 0)).toEqual([])
  expect(await savedEcho(page, 1)).toEqual(second)
})

test('rapid requests during a full transition settle on the last requested specimen', async ({ page }) => {
  await visit(page)
  await stage(page).press('2')
  await specimen(page, 1)
  for (const key of ['3', '4', '1', '2', '4', '3']) await page.keyboard.press(key)
  await expect(page).toHaveURL(/#moonveil$/)
  await expect(page.locator('#name')).toHaveText('Moonveil', { timeout: 10000 })
  await specimen(page, 2)
  await expect
    .poll(() => page.evaluate(() => Number(localStorage.getItem('molt:seen')) & 4), { timeout: 10000 })
    .toBe(4)
  await expect(page).toHaveTitle(/Moonveil/)
  await page.goBack()
  await expect(page).toHaveURL(/#rose-ash$/)
  await specimen(page, 3)
  await page.locator('#home').click()
  await expect(page.locator('#name')).toHaveText('Emberwing', { timeout: 10000 })
  await specimen(page, 0)
})

test('the fifth specimen becomes available after visiting all four and holding the center', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page, '/#solstice')
  await specimen(page, 0)
  await expect(page.locator('#species button')).toHaveCount(4)
  for (const id of [1, 2, 3]) {
    await stage(page).press(String(id + 1))
    await specimen(page, id)
    await expect
      .poll(() => page.evaluate(() => Number(localStorage.getItem('molt:seen'))))
      .toBe((1 << (id + 1)) - 1)
  }
  await stage(page).focus()
  await page.keyboard.down('Space')
  try {
    await expect(page.locator('#total')).toHaveText('05', { timeout: 10000 })
  } finally {
    await page.keyboard.up('Space')
  }
  await expect(page).toHaveURL(/#solstice$/)
  await specimen(page, 4)
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#species button')).toHaveCount(5)
  await expect(page.locator('#name')).toHaveText('Solstice')
  await page.locator('#next').click()
  await specimen(page, 0)
})

test('the guide can queue a specimen and quality while the first plate is still loading', async ({
  page,
}) => {
  let release
  const hold = new Promise((resolve) => {
    release = resolve
  })
  const request = page.waitForRequest('**/plates/0.bin')
  await page.route('**/plates/0.bin', async (route) => {
    await hold
    await route.continue()
  })
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await request
    await expect(page.locator('#loading')).toBeVisible()
    await page.locator('#menu').click()
    await page.getByLabel('Detail', { exact: true }).selectOption('Eco')
    await page.locator('#collection button').nth(2).click()
    await expect(page).toHaveURL(/#moonveil$/)
  } finally {
    release()
  }
  await expect(page.locator('#loading')).toBeHidden()
  await specimen(page, 2)
  await page.reload()
  await expect(page.locator('#loading')).toBeHidden()
  await specimen(page, 2)
  await page.locator('#menu').click()
  await expect(page.getByLabel('Detail', { exact: true })).toHaveValue('Eco')
})
