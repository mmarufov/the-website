// Capture art without type at a selection of camera stops for the print edition.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
const server = await createServer({ server: { host: '127.0.0.1', port: 5182, hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(server.resolvedUrls.local[0] + 'study.html')
  await p.waitForFunction(() => window.ready)
  await mkdir('public/stills', { recursive: true })
  for (const [w, h, suffix] of [
    [1600, 1000, ''],
    [780, 1688, '-p'],
  ]) {
    const shots = await p.evaluate(
      ([w, h]) => {
        const api = window.stage
        api.size(w, h, 1)
        return [0, 1, 2, 3, 4, 5, 4].map((id, index) => {
          window.show(id, [3.6, 5.7, 4.7, 1.5, 3, 3.4][id], -1, index === 6 ? 0 : 1, { alpha: 0 })
          return api.renderer.domElement.toDataURL('image/webp', 0.92)
        })
      },
      [w, h],
    )
    for (let i = 0; i < shots.length; i++) {
      const file = 'public/stills/' + (i === 6 ? '4-dark' : i) + suffix + '.webp'
      const buf = Buffer.from(shots[i].split(',')[1], 'base64')
      if (buf.length < 12000) throw Error('Empty render in ' + file)
      await writeFile(file, buf)
      console.log(file, buf.length)
    }
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
  await server.close()
}
