import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
import { createServer } from 'vite'
const server = await createServer({ server: { host: '127.0.0.1', port: 5276, hmr: false } })
await server.listen()
const b = await chromium.launch(process.env.CHROME ? { channel: 'chrome' } : {})
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1.5 })
  await p.goto(server.resolvedUrls.local[0] + 'molt.svg')
  await mkdir('public/prints', { recursive: true })
  const images = await p.evaluate(async () => {
    const { load, Stage } = await import('/src/stage.js')
    const canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas')
    const st = new Stage(canvas, await load(0))
    const out = []
    for (let id = 0; id < 5; id++) {
      let data = await load(id)
      st.set(data, data)
      st.u.quiet.value = 1
      st.body.update(id * 0.1, 2000, 2000, 0, id)
      st.u.offsets.value = st.read.textures[0]
      st.u.velocities.value = st.read.textures[1]
      st.camera.fov = (Math.atan(900 / 3800) * 360) / Math.PI
      st.camera.updateProjectionMatrix()
      st.renderer.clear()
      st.renderer.render(st.world, st.camera)
      out.push(canvas.toDataURL('image/webp', 0.94))
    }
    const grain = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas')
    grain.width = grain.height = 180
    const g = grain.getContext('2d')
    let s = 888
    for (let i = 0; i < 180 * 180; i++) {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0
      g.fillStyle = 'hsl(0,0%,' + s / 42949673 + '%)'
      g.fillRect(i % 180, Math.floor(i / 180), 1, 1)
    }
    out.push(grain.toDataURL())
    return out
  })
  for (const [i, url] of images.entries())
    await writeFile(
      i === 5 ? 'src/grain.png' : 'public/prints/' + i + '.webp',
      Buffer.from(url.split(',')[1], 'base64'),
    )
} finally {
  await b.close()
  await server.close()
}
