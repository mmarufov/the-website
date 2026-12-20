import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('the five original tables contain valid geometry and distinct color ranges', async () => {
  const sizes = new Set()
  for (let i = 0; i < 5; i++) {
    const b = await readFile('public/plates/' + i + '.bin')
    expect(b.length % 8).toEqual(0)
    expect(b.length / 4).toBeGreaterThan(75000)
    expect(b.length / 4).toBeLessThanOrEqual(512 * 256)
    sizes.add(b.length)
    let invalid = 0,
      max = 0,
      min = 255,
      fore = 0,
      hind = 0
    for (let j = 0; j < b.length; j += 8) {
      if (b.readUInt16LE(j) > 580 * 64 || b.readUInt16LE(j + 2) > 800 * 64) invalid++
      if (b[j + 4] > 127) hind++
      else fore++
      max = Math.max(max, b[j + 5])
      min = Math.min(min, b[j + 5])
    }
    expect(Math.min(fore, hind)).toBeGreaterThan(10000)
    expect(invalid).toBe(0)
    expect(max - min).toBeGreaterThan(160)
  }
  expect(sizes.size).toBe(5)
})

test('Canvas mode supports navigation, painting and replay without WebGL', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : context.call(this, type, ...args)
    }
  })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-render', 'print')
  await page.keyboard.press('m')
  await page.locator('#stain').click()
  await page.locator('#close').click()
  await page.mouse.move(422, 276)
  await page.mouse.down()
  await page.mouse.move(765, 420, { steps: 12 })
  await page.mouse.up()
  await page.locator('#echo').click()
  await expect(page.locator('#echo')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#name')).toHaveText('Blue Hour')
  await expect.poll(() => page.evaluate(() => Number(localStorage['molt:seen']))).toBe(3)
  const count = await page.evaluate(() => {
    const ctx = document.querySelector('canvas').getContext('2d')
    const a = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data
    let blue = 0
    for (let i = 0; i < a.length; i += 4) if (a[i + 2] > a[i] + 50 && a[i + 3] > 220) blue++
    return blue
  })
  expect(count).toBeGreaterThan(10000)
  expect(errors).toEqual([])
})

test('initial plate failure automatically selects the print path', async ({ page }) => {
  await page.route('**/plates/0.bin', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-render', 'print')
  await expect(page.locator('#loading')).toBeHidden()
})

test('a bad destination can be retried without losing the current scene', async ({ page }) => {
  await page.route('**/plates/2.bin', (r) => r.fulfill({ body: 'broken' }))
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
  await page.keyboard.press('3')
  await expect(page.locator('#toast')).toHaveText(/Try again/)
  await expect(page.locator('#name')).toHaveText('Emberwing')
  await page.unroute('**/plates/2.bin')
  await page.keyboard.press('3')
  await expect(page.locator('#name')).toHaveText('Moonveil')
})

test('losing and restoring WebGL recreates draws and responds to input', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/?bench')
  await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
  const supported = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    const gl = c.getContext('webgl2')
    const ext = gl.getExtension('WEBGL_lose_context')
    if (!ext) return false
    c.addEventListener('webglcontextlost', () => {
      window.lost = true
      setTimeout(() => ext.restoreContext(), 300)
    })
    c.addEventListener('webglcontextrestored', () => {
      window.restored = true
    })
    ext.loseContext()
    return true
  })
  test.skip(!supported, 'Browser does not expose WEBGL_lose_context')
  await page.waitForFunction(() => window.lost && window.restored)
  await page.keyboard.press('2')
  await expect.poll(() => page.evaluate(() => window.__moltStats.scales)).toBe(112184)
  await expect.poll(() => page.evaluate(() => Number(localStorage['molt:seen']))).toBe(3)
  const output = await page.locator('#stage').screenshot()
  expect(output.length).toBeGreaterThan(60000)
  expect(errors).toEqual([])
})

test('no storage access and missing custom fonts leave play usable', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Private storage')
      },
    }),
  )
  await page.route('**/*.woff2', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('#loading')).toBeHidden()
  await page.keyboard.press('Space')
  await expect(page.locator('#echo')).toBeVisible()
  await page.keyboard.press('4')
  await expect(page.locator('#name')).toHaveText('Rose Ash')
  expect(errors).toEqual([])
})

test('an echo URL plays on a clean visit without overwriting private storage', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.testShare = text
        },
      },
    }),
  )
  await page.goto('/')
  await expect(page.locator('#loading')).toBeHidden()
  await page.mouse.move(340, 303)
  await page.mouse.down()
  await page.mouse.move(713, 320, { steps: 9 })
  await page.mouse.up()
  await page.locator('#menu').click()
  await page.locator('#share').click()
  const link = await page.evaluate(() => window.testShare)
  expect(link).toMatch(/#emberwing~[\w-]+$/)
  await page.evaluate(() => localStorage.clear())
  await page.goto('about:blank')
  await page.goto(link)
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#echo')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => localStorage.getItem('molt:echo:0'))).toBeNull()
  await page.locator('#echo').click()
  await expect(page.locator('#echo')).toHaveAttribute('aria-pressed', 'false')
})
