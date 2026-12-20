import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { href, chapters } from '../src/story.js'
import assert from 'node:assert/strict'
const root = resolve(existsSync('../.context') ? '../.context' : '.context')
const output = root + '/Fathom'
const base = 'http://localhost:4174'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const gallery = [
  '# Fathom',
  'Unedited screenshots from the local Chrome production preview. Desktop views are 1680 × 1050. Portrait views use a simulated touch device at 390 × 844 CSS pixels and device scale factor 2. The gallery shows both endings.',
]
const bad = []
async function visit(phone) {
  const p = await browser.newPage(
    phone
      ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1680, height: 1050 } },
  )
  p.on('pageerror', (e) => bad.push(e.message))
    .on('console', (m) => {
      if (m.type() === 'error') bad.push(m.text())
    })
    .on('response', (r) => {
      if (r.status() >= 400) bad.push(r.url())
    })
  const sleep = (ms) => p.waitForTimeout(ms)
  async function snap(id, name, delay = 0) {
    if (delay) await sleep(delay)
    const file = output + '/' + (phone ? 'portrait-' : '') + id + '.png'
    await p.screenshot({ path: file })
    gallery.push('## ' + name, '![' + name + '](<' + file + '>)')
    console.log(file)
  }
  for (const i of phone ? [0, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5]) {
    await p.goto(base + href(i))
    await p.waitForSelector('html[data-render="webgl"]', { state: 'attached' })
    await p.evaluate(() => document.fonts.ready)
    await sleep(1210)
    if (i === 4) {
      await p.locator('#decisions button').click()
      await sleep(3400)
    }
    await snap(i, chapters[i].name)
    if (i === 2 && !phone) {
      await p.locator('#signal').click()
      await snap('scan', 'The reply in the water', 850)
    }
    if (i === 3 && !phone) {
      await p.mouse.move(680, 550)
      await p.mouse.down()
      await snap('memory', 'Holding the scene', 1930)
      await p.mouse.up()
    }
    if (i === 5 && !phone) {
      await p.getByText('Add a beat', { exact: true }).click()
      await snap('five', 'One ending', 4080)
      await p.getByText('Choose again').click()
      await p.getByText('Just listen').click()
      await snap('listen', 'Another ending', 2040)
      await p.locator('#menu').click()
      await snap('chapters', 'Chapter index', 690)
    }
  }
  await p.goto(base + '/logbook/#entry-3')
  await p.evaluate(async () => {
    await document.fonts.ready
    await document.querySelector('#entry-3 img').decode()
  })
  await snap('book', 'The logbook', 480)
  await p.goto(base + '/echo/')
  await p.waitForSelector('#trace[width]')
  await sleep(650)
  for (const ms of [195, 335, 290, 220, 452, 305]) {
    await p.locator('#tap').click()
    await sleep(ms)
  }
  await p.waitForFunction(() => !document.querySelector('#share').disabled)
  await snap('signal', 'Your own signal', 200)
  await p.close()
}
try {
  gallery.push('# At sea')
  await visit(false)
  gallery.push('# Portrait edition')
  await visit(true)
  assert.deepEqual(bad, [])
  await writeFile(root + '/Fathom-Gallery.md', gallery.join('\n\n') + '\n')
} finally {
  await browser.close()
}
