// Run the vector plate atelier inside Chromium for consistent Path2D support.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const b = await chromium.launch(process.env.CHROME ? { channel: 'chrome' } : {})
try {
  const p = await b.newPage()
  const code = await readFile('scripts/plates.js', 'utf8')
  await p.addScriptTag({ content: code.replaceAll('export function', 'function') })
  await mkdir('public/plates', { recursive: true })
  for (let i = 0; i < 5; i++) {
    const raw = Buffer.from(await p.evaluate((i) => sample(i), i), 'base64')
    if (raw.length / 8 > 131072) throw Error('Wing exceeds texture')
    console.log('plate', i, 'scales', raw.length / 4)
    await writeFile('public/plates/' + i + '.bin', raw)
  }
} finally {
  await b.close()
}
