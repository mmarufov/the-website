import { test, expect } from '@playwright/test'

const ready = async (page, path = '/', type = 'webgl') => {
  await page.goto(path)
  await expect(page.locator('html')).toHaveAttribute('data-render', type)
}
const noGL = async (page) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type.startsWith('webgl')) return null
      return orig.call(this, type, ...args)
    }
  })
}
test('All eight HTML destinations work as fresh tabs with no external requests', async ({ page }) => {
  const bad = []
  page
    .on('pageerror', (e) => bad.push(e.message))
    .on('console', (m) => {
      if (m.type() === 'error') bad.push(m.text())
    })
    .on('request', (r) => {
      if (!['127.0.0.1', ''].includes(new URL(r.url()).hostname)) bad.push(r.url())
    })
    .on('response', (r) => {
      if (r.status() >= 400) bad.push(r.url())
    })
  const titles = []
  for (const dir of ['', 'kelp', 'choir', 'nereid', 'reply', 'surface', 'echo', 'logbook']) {
    await page.goto('/' + (dir ? dir + '/' : ''))
    if (!['logbook', 'echo'].includes(dir))
      await expect(page.locator('html')).toHaveAttribute('data-render', 'webgl')
    if (dir === 'echo')
      await expect.poll(() => page.locator('#trace').evaluate((c) => c.width)).toBeGreaterThan(300)
    if (dir === 'logbook')
      await Promise.all(
        (await page.locator('article img').all()).map((a) =>
          a.evaluate(async (image) => {
            image.loading = 'eager'
            await image.decode()
          }),
        ),
      )
    titles.push(await page.title())
  }
  expect(new Set(titles).size).toEqual(8)
  expect(bad).toEqual([])
})

test('Hold on water, leave the memory, then recall with H without sending a signal', async ({ page }) => {
  await ready(page, '/choir/')
  await page.mouse.move(548, 428)
  await page.mouse.down()
  await expect(page.locator('#memory')).toHaveCSS('opacity', '1')
  await expect(page.locator('#memory')).toContainText('breathe')
  await expect(page.locator('#copy')).toHaveCSS('visibility', 'hidden')
  await page.mouse.up()
  await expect(page.locator('#memory')).toHaveCSS('opacity', '0')
  await expect(page.locator('#signal')).toHaveAccessibleName('Send signal')
  await expect(page.locator('#copy')).toBeVisible()
  await page.keyboard.down('h')
  await expect(page.locator('#memory')).toHaveCSS('opacity', '1')
  await page.keyboard.up('h')
  await expect(page.locator('#memory')).toHaveCSS('opacity', '0')
})

test('An outgoing signal cannot gain a false answer by moving into the next room', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ready(page, '/nereid/')
  await page.locator('#signal').click()
  await page.locator('#next').click()
  await expect(page).toHaveURL(/\/reply\/$/)
  await expect(page.locator('#signal')).toHaveAccessibleName('Listening')
  await page.waitForTimeout(1130)
  await expect(page.locator('#signal')).toHaveAccessibleName('Send signal')
  await expect(page.getByRole('button', { name: 'Knock back' })).toBeVisible()
})

test('No WebGL still delivers portrait and landscape photos, both outcomes and a musical reply', async ({
  page,
}) => {
  await noGL(page)
  const requests = []
  page.on('response', (r) => {
    if (r.url().includes('/stills/') && r.status() === 200) requests.push(new URL(r.url()).pathname)
  })
  await ready(page, '/', 'still')
  await expect(page.getByRole('heading', { name: 'Fathom' })).toBeVisible()
  await expect.poll(() => requests).toContain('/stills/0.webp')
  await page.setViewportSize({ width: 375, height: 800 })
  await expect.poll(() => requests).toContain('/stills/0-p.webp')
  await page.keyboard.press('5')
  await expect.poll(() => requests).toContain('/stills/4-dark-p.webp')
  expect(requests).not.toContain('/stills/4-p.webp')
  await page.getByRole('button', { name: 'Knock back' }).click()
  await expect.poll(() => requests).toContain('/stills/4-p.webp')
  await page.locator('#next').click()
  await page.getByRole('button', { name: 'Just listen' }).click()
  await expect(page.locator('#copy p')).toContainText('cabin door')
  await page.getByRole('button', { name: 'Choose again' }).click()
  await page.getByRole('button', { name: 'Add a beat' }).click()
  await page.locator('#decisions a[href="/echo/"]').click()
  await page.locator('#tap').click()
  await expect(page.locator('#cue')).toHaveText('She remembered every beat.')
})

test('Missing scene module, blocked font and unavailable storage preserve the story', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Unavailable')
      },
    })
  })
  await page.route(/\/assets\/scene-.*\.js/, (route) => route.abort())
  await page.route(/\.woff2?$/, (route) => route.abort())
  await ready(page, '/kelp/', 'still')
  await page.getByRole('button', { name: 'Chapters' }).click()
  await page.locator('#detail').selectOption('low')
  await page.keyboard.press('Escape')
  await page.locator('#next').click()
  await expect(page.locator('body')).toHaveAttribute('data-page', '2')
  await expect(page.locator('#copy p')).toContainText('forty metres')
})

test('Playback of a compact rhythm works on a fresh visit and malformed data is discarded', async ({
  page,
}) => {
  await page.goto('/echo/')
  const tap = page.locator('#tap'),
    player = page.locator('#play')
  await tap.click()
  await page.waitForTimeout(248)
  await page.keyboard.press('Space')
  await page.waitForTimeout(355)
  await tap.click()
  await expect(page.locator('#cue')).toHaveText('She remembered every beat.')
  await expect(page).toHaveURL(/#r0[0-9a-zA-Z_-]{2}$/)
  const score = page.url()
  await page.reload()
  await expect(page.locator('#cue')).toContainText('Someone left you')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true')
  await player.click()
  await expect(page.locator('#cue')).toHaveText('Sending…')
  await expect(page.locator('#cue')).toHaveText('An answer from below.')
  await expect(page.locator('#cue')).toHaveText('She remembered every beat.')
  expect(page.url()).toEqual(score)
  await page.locator('#clear').click()
  await expect(player).toBeDisabled()
  await expect(page).toHaveURL(/\/echo\/$/)
  await page.goto('/echo/#r0__000')
  await page.reload()
  await expect(player).toBeDisabled()
  await expect(page.locator('#cue')).toContainText('Tap a rhythm')
})

test('Direct navigation while the camera is moving always lands on the latest destination', async ({
  page,
}) => {
  await ready(page)
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(390)
  await page.keyboard.press('4')
  await page.waitForTimeout(250)
  await page.keyboard.press('3')
  await expect(page.locator('body')).toHaveAttribute('data-settled', '2')
  await expect(page).toHaveURL(/\/choir\/$/)
  await page.goBack()
  await expect(page.locator('body')).toHaveAttribute('data-settled', '0')
})

test('The scene caption and alternative edition wait for the story reveal', async ({ page }) => {
  await noGL(page)
  await ready(page, '/reply/', 'still')
  await expect(page.locator('#alt')).not.toContainText(/whale/i, { timeout: 900 })
  await expect(page.locator('#still')).toHaveCSS('background-image', /4-dark.webp/)
  await page.getByRole('button', { name: 'Knock back' }).click()
  await expect(page.locator('#alt')).toContainText(/whale/i)
  await expect(page.locator('#still')).toHaveCSS('background-image', /4.webp/)
  await expect(page.locator('#narration')).toContainText('I know that scar.')
  await page.reload()
  await expect(page.locator('#copy p')).toContainText('cut free')
})

test('Reading supporting material preserves the ending in the original history entry', async ({ page }) => {
  await ready(page, '/surface/')
  await page.getByRole('button', { name: 'Just listen' }).click()
  await page.locator('#decisions a[href="/logbook/"]').click()
  await expect(page.locator('#resume')).toHaveAttribute('href', '/surface/', { timeout: 1000 })
  await page.goBack()
  await expect(page.locator('#copy h1')).toHaveText('I know.')
  await page.locator('#decisions a[href="/echo/"]').click()
  await page.locator('a[href="/surface/"]').click()
  await expect(page.locator('#copy h1')).toHaveText('I know.')
  await page.locator('#next').click()
  await expect(page).toHaveURL(/:\d+\/$/)
  await page.keyboard.press('End')
  await expect(page.getByRole('button', { name: 'Just listen' })).toBeVisible()
})

test('A new recording receives all three reply beats before sharing becomes available', async ({ page }) => {
  await page.goto('/echo/')
  await page.evaluate(() => {
    const positions = []
    window.beatPositions = positions
    const tape = document.querySelector('#tape')
    new MutationObserver(() => {
      if (document.querySelector('#cue').textContent !== 'An answer from below.') return
      const i = [...tape.children].findIndex((el) => el.classList.contains('lit'))
      if (i >= 0 && i !== positions.at(-1)) positions.push(i)
    }).observe(tape, { attributes: true, attributeFilter: ['class'], subtree: true })
  })
  const tap = page.locator('#tap')
  for (let i = 0; i < 3; i++) {
    if (i) await page.waitForTimeout(335)
    await tap.click()
  }
  await expect(page.locator('#cue')).toHaveText('She remembered every beat.')
  const positions = await page.evaluate(() => window.beatPositions)
  expect(positions).toHaveLength(3)
  expect(positions[0]).toBeLessThan(positions[1])
  expect(positions[1]).toBeLessThan(positions[2])
  await expect(page.locator('#share')).toBeEnabled()
})
