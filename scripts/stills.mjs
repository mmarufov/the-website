// Local contact sheet inputs. These are regular, unedited screen captures.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const output = '.context/stills'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  const snap = async (name, ms = 500) => {
    await p.waitForTimeout(ms)
    await p.screenshot({ path: output + '/' + name + '.png' })
  }
  const base = 'http://127.0.0.1:4173/'
  await p.goto(base)
  await p.waitForSelector('html[data-render="webgl"]', { state: 'attached' })
  await snap('01', 2670)
  await p.mouse.move(1130, 385)
  await p.mouse.down()
  await snap('flight', 815)
  await p.mouse.move(876, 628, { steps: 18 })
  await p.mouse.up()
  await p.mouse.move(1599, 999)
  await p.keyboard.press('2')
  await snap('crossing', 1040)
  await snap('02', 2110)
  await p.keyboard.press('+')
  await p.keyboard.press('+')
  await p.keyboard.press('+')
  await snap('close', 1170)
  await p.locator('#back').click()
  await p.keyboard.press('3')
  await snap('03', 2750)
  await p.keyboard.press('d')
  await p.keyboard.press('4')
  await snap('04', 2960)
  await p.locator('#stage').focus()
  await p.keyboard.down('Space')
  await snap('orbit', 2280)
  await p.waitForFunction(() => document.querySelector('#number').textContent === '05')
  await p.keyboard.up('Space')
  await snap('05', 2650)
  await p.keyboard.press('m')
  await snap('guide')
  await p.keyboard.press('Escape')
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  await mobile.goto(base)
  await mobile.waitForSelector('html[data-render="webgl"]', { state: 'attached' })
  await mobile.waitForTimeout(1900)
  await mobile.screenshot({ path: output + '/mobile.png' })
  await mobile.touchscreen.tap(129, 348)
  await mobile.waitForTimeout(360)
  await mobile.screenshot({ path: output + '/tap.png' })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
