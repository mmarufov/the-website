// Run from second/ with node scripts/test-audio.mjs [chrome|webkit] [--wav].
import { chromium, webkit } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const engine = process.argv.includes('webkit') ? 'webkit' : 'chrome'
const write = process.argv.includes('--wav')
const source = await readFile('src/audio.js', 'utf8')
const browser =
  engine === 'webkit'
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })

try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', async (route) => {
    const js = route.request().url().endsWith('audio.js')
    await route.fulfill({
      contentType: js ? 'application/javascript' : 'text/html',
      body: js ? source : '<button>Enable</button>',
    })
  })
  await page.goto('http://sound.test/')
  await page.evaluate(async () => {
    const { Sound } = await import('/audio.js')
    window.Instrument = Sound
    const s = (window.sound = new Sound())
    s.tick(3, 1, -0.8)
    s.mute()
    s.call()
    s.ping()
    s.chime()
    s.answer()
    s.setVolume(1.2)
    if (s.ctx || s.enabled || s.volume !== 1)
      throw Error('Sound was active before consent or volume was not clamped')
    document.querySelector('button').onclick = async () => {
      const ready = s.enable()
      const ctx = s.ctx
      // Inspect the final mix while keeping the live test muted on this computer.
      const sink = ctx.createGain()
      sink.gain.value = 0
      sink.connect(ctx.destination)
      const meter = (window.meter = ctx.createAnalyser())
      s.output.disconnect()
      s.output.connect(meter)
      meter.connect(sink)
      if (!(await ready)) throw Error('Activation failed')
      s.tick(0, 0, 0)
      s.call()
      window.running = true
    }
  })
  await page.click('button')
  await page.waitForFunction(() => window.running && window.sound.ctx.state === 'running')
  await page.waitForFunction(() => {
    const data = new Float32Array(2048)
    window.meter.getFloatTimeDomainData(data)
    return data.some((v) => Math.abs(v) > 0.02)
  })
  await page.evaluate(() => window.sound.visibility(false))
  await page.waitForFunction(() => window.sound.ctx.state === 'suspended')
  await page.evaluate(() => window.sound.visibility(true))
  await page.waitForFunction(() => window.sound.ctx.state === 'running')
  await page.evaluate(() => window.sound.mute())
  await page.waitForFunction(() => !window.sound.enabled && window.sound.ctx.state === 'suspended')
  await page.click('button')
  await page.waitForFunction(() => window.sound.enabled && window.sound.ctx.state === 'running')
  await page.evaluate(() => window.sound.ctx.close())
  console.log(engine, 'passed live consent, waveform, visibility, mute and resume')
  for (const scenario of ['signals', 'journey', 'endings', 'stress']) {
    const stats = await page.evaluate(
      async ({ scenario, write }) => {
        const rate = 48000
        const duration = { signals: 9, journey: 49, endings: 14, stress: 11 }[scenario]
        const ctx = new OfflineAudioContext(2, rate * duration, rate)
        let t = 0
        const s = new window.Instrument({ context: ctx, now: () => t })
        s.setVolume(1)
        if (!(await s.enable())) throw Error('No offline graph')
        for (let i = 0; i < duration * 60; i++) {
          t = i / 60
          const x = Math.sin(2.4 * t)
          if (scenario === 'journey') {
            s.tick(Math.min(t / 8, 5), t >= 40 ? 0 : 0.125, x)
            if ([0.5, 24.5, 33].includes(t)) s.call()
            if ([4, 14, 18].includes(t)) s.ping()
            if (t === 10) s.chime()
            if (t === 35.5 || t === 43) s.answer()
          } else if (scenario === 'endings') {
            s.tick(5, 0, 0)
            if (t === 0.5) s.coda('listen')
            if (t === 6) s.coda('add')
          } else if (scenario === 'signals') {
            if (t === 0.5) s.call()
            if (t === 4) s.answer()
          } else {
            s.tick((i % 6) + 0.15, (-1) ** i * 8, x)
            s.ping()
            s.call()
            s.answer()
            s.chime()
            if (i % 20 === 0) s.coda(i % 40 === 0 ? 'listen' : 'add')
          }
          if (t === duration - 0.75) s.setVolume(0)
        }
        const buffer = await ctx.startRendering()
        const left = buffer.getChannelData(0)
        const right = buffer.getChannelData(1)
        let l2 = 0,
          r2 = 0,
          side = 0,
          peak = 0,
          faded = 0
        const pcm = write ? new Int16Array(left.length * 2) : null
        for (let i = 0; i < left.length; i++) {
          const l = left[i],
            r = right[i]
          l2 += l * l
          r2 += r * r
          side += (l - r) ** 2
          peak = Math.max(peak, Math.abs(l), Math.abs(r))
          if (i > left.length - rate / 5) faded = Math.max(faded, Math.abs(l), Math.abs(r))
          if (pcm) {
            pcm[i * 2] = Math.round(l * 32767)
            pcm[i * 2 + 1] = Math.round(r * 32767)
          }
        }
        function tone(start, hz) {
          let re = 0,
            im = 0
          for (let i = 0; i < rate / 10; i++) {
            const w = (2 * Math.PI * i * hz) / rate
            const v = left[Math.round(rate * start) + i]
            re += Math.cos(w) * v
            im += Math.sin(w) * v
          }
          return (Math.hypot(re, im) * 20) / rate
        }
        const motif =
          scenario === 'signals'
            ? [
                [0.55, 622.25],
                [1.01, 698.46],
                [1.55, 554.37],
                [2.35, 554.37],
                [4.2, 155.56],
                [4.81, 174.61],
                [6.12, 138.59],
              ].map(([start, hz]) => tone(start, hz))
            : scenario === 'endings'
              ? [
                  [1.762, 311.13],
                  [2.24, 349.23],
                  [3.06, 277.18],
                  [8.35, 830.61],
                  [9.17, 311.13],
                  [9.64, 349.23],
                  [10.5, 277.18],
                  [11.36, 415.3],
                  [11.81, 554.37],
                ].map(([start, hz]) => tone(start, hz))
              : []
        if (pcm) window.bytes = new Uint8Array(pcm.buffer)
        const rms = (v) => Math.sqrt(v / left.length)
        return { scenario, rate, duration, rmsL: rms(l2), rmsR: rms(r2), side: rms(side), peak, faded, motif }
      },
      { scenario, write },
    )
    console.log(JSON.stringify(stats))
    assert(stats.rmsL > 0.015 && stats.rmsR > 0.015 && stats.side > 0.003, 'expected stereo signal')
    assert(stats.peak < 0.95 && stats.faded < 0.0001, 'unexpected clipping or incomplete fade')
    stats.motif.forEach((v, i) =>
      assert(v > (scenario === 'signals' && i < 4 ? 0.035 : 0.004), 'missing motif tone ' + i),
    )
    if (write) {
      const size = stats.duration * stats.rate * 4
      const file = Buffer.alloc(44 + size)
      file.write('RIFF', 0)
      file.writeUInt32LE(36 + size, 4)
      file.write('WAVEfmt ', 8)
      file.writeUInt32LE(16, 16)
      file.writeUInt16LE(1, 20)
      file.writeUInt16LE(2, 22)
      file.writeUInt32LE(stats.rate, 24)
      file.writeUInt32LE(stats.rate * 4, 28)
      file.writeUInt16LE(4, 32)
      file.writeUInt16LE(16, 34)
      file.write('data', 36)
      file.writeUInt32LE(size, 40)
      for (let pos = 0; pos < size; pos += 524288) {
        const encoded = await page.evaluate((offset) => {
          const bytes = window.bytes.subarray(offset, offset + 524288)
          let binary = ''
          for (let j = 0; j < bytes.length; j += 16384)
            binary += String.fromCharCode(...bytes.subarray(j, j + 16384))
          return btoa(binary)
        }, pos)
        Buffer.from(encoded, 'base64').copy(file, pos + 44)
      }
      const folder = process.env.WAV_DIR || '.context/tmp/audio'
      await mkdir(folder, { recursive: true })
      await writeFile(folder + '/' + engine + '-' + scenario + '.wav', file)
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
