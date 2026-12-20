// Run after starting the production preview, from the repository root.
//   node scripts/film.mjs                 29.6 s at 1920 x 1200, 30 fps
//   FPS=60 node scripts/film.mjs          same choreography at 60 fps
//   node scripts/film.mjs --smoke         20 frames, separate test file
// Requires Playwright, installed Chrome, ffmpeg (libx264 + AAC) and ffprobe.
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const smoke = process.argv.includes('--smoke')
const fps = Number(process.env.FPS || 30)
assert([30, 60].includes(fps), 'Use 30 or 60 fps for integral 48 kHz audio blocks')
const frames = smoke ? 20 : Math.round(29.6 * fps)
const width = 1920,
  height = 1200,
  rate = 48000
const url = 'http://127.0.0.1:4173/'
const target = '.context/tmp/' + (smoke ? 'demo-smoke' : 'demo') + '.mp4'
const command = (tool, args) =>
  execFileSync(tool, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
command('ffmpeg', ['-version'])
command('ffprobe', ['-version'])

// Execute the released page unchanged. The browser harness substitutes a
// film clock and an offline audio device. All image and note generation,
// control handlers and simulation steps run in the original application.
function installClock({ fps, frames, rate }) {
  localStorage.setItem('molt:quality', JSON.stringify('Fine'))
  let seed = 3762479
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  const queue = new Map(),
    starts = new WeakMap()
  let frame = 0,
    sequence = 0,
    audio,
    enabledAt
  const time = () => 1000 + (1000 * frame) / fps
  Object.defineProperty(performance, 'now', { value: time })
  window.requestAnimationFrame = (callback) => {
    queue.set(++sequence, callback)
    return sequence
  }
  window.cancelAnimationFrame = (id) => queue.delete(id)

  // The application schedules absolute AudioParam automation, oscillators
  // and samples from currentTime. Queue all those same events, then render
  // once. Audio time starts at the sound toggle. Prepend the silent frames.
  window.AudioContext = class Recorder extends OfflineAudioContext {
    constructor() {
      super(2, ((frames - frame) * rate) / fps, rate)
      audio = this
      enabledAt = frame
    }
    get currentTime() {
      return (frame - enabledAt) / fps
    }
    get state() {
      return 'running'
    }
    async resume() {}
  }

  window.film = {
    setFrame(i) {
      frame = i
    },
    draw() {
      // boot() rendered frame zero before signaling readiness.
      if (frame) {
        const work = [...queue.values()]
        queue.clear()
        if (!work.length) throw new Error('Animation loop stopped during capture')
        for (const callback of work) callback(time())
      }
      for (const animation of document.getAnimations()) {
        if (!starts.has(animation)) {
          starts.set(animation, time())
          animation.pause()
        }
        const age = time() - starts.get(animation)
        const end = animation.effect.getComputedTiming().endTime
        if (age >= end) animation.finish()
        else animation.currentTime = age
      }
    },
    async mixdown() {
      if (!audio || document.querySelector('#sound').ariaPressed !== 'true') throw new Error('Silent capture')
      const buffer = await audio.startRendering()
      const left = buffer.getChannelData(0),
        right = buffer.getChannelData(1)
      const stereo = new Float32Array((2 * frames * rate) / fps)
      const offset = (2 * enabledAt * rate) / fps
      let peak = 0
      for (let i = 0; i < buffer.length; i++) {
        stereo[offset + 2 * i] = left[i]
        stereo[offset + 2 * i + 1] = right[i]
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
      }
      const bytes = new Uint8Array(stereo.buffer)
      const chunks = []
      for (let i = 0; i < bytes.length; i += 32768) {
        chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 32768))))
      }
      return { chunks, peak }
    },
  }
}

const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u)
const cubic = (a, b, c, d, u) =>
  (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * c + u ** 3 * d

// Coordinates are fractions of the actual viewport. Pointer capture and
// release use real browser mouse events. Wheel deltas feed the page's own
// exponential lens control in small increments, like a trackpad.
async function choreography(page, frame) {
  const at = (t) => frame === Math.round(t * fps)
  const between = (a, b) => frame >= Math.round(a * fps) && frame <= Math.round(b * fps)
  const phase = (a, b) => ease((frame - Math.round(a * fps)) / (Math.round(b * fps) - Math.round(a * fps)))
  const move = (x, y) => page.mouse.move(width * x, height * y)
  const click = (id) =>
    page.evaluate((id) => {
      const el = document.getElementById(id)
      if (!el || el.hidden) throw new Error('Control unavailable: ' + id)
      el.click()
    }, id)
  const leave = () => page.mouse.move(-3, -3)
  const stroke = async (start, end, xs, ys) => {
    if (!between(start, end)) return
    const u = phase(start, end)
    await move(cubic(...xs, u), cubic(...ys, u))
    if (at(start)) await page.mouse.down()
    if (at(end)) await page.mouse.up()
  }

  if (at(0.2)) await click('sound')
  await stroke(1.48, 3.98, [0.266, 0.382, 0.574, 0.731], [0.333, 0.82, 0.104, 0.51])
  if (at(4.09)) await leave()
  if (at(4.25)) await click('echo')
  if (at(6.31)) {
    await move(0.5, 0.478)
    await page.mouse.down()
  }
  if (at(6.36)) await move(0.501, 0.479)
  if (at(9.56)) await page.mouse.up()
  if (at(9.65)) await leave()
  if (at(11.1) || at(18.86) || at(25.06)) await click('next')

  if (between(13.95, 18.22)) {
    const lens = (i) => {
      const t = i / fps
      const u = Math.min(1, Math.max(0, (t - 13.95) / 1.42))
      const v = Math.min(1, Math.max(0, (t - 16.84) / 1.36))
      return Math.log(2.65) * (ease(u) - ease(v))
    }
    const u = phase(13.95, 18.22)
    const deltaY = -(lens(frame) - lens(frame - 1)) / 0.00145
    await page.evaluate(
      ({ x, y, deltaY }) => {
        document.getElementById('stage').dispatchEvent(
          new WheelEvent('wheel', {
            clientX: x * innerWidth,
            clientY: y * innerHeight,
            deltaY,
            bubbles: true,
            cancelable: true,
          }),
        )
      },
      { x: cubic(0.55, 0.88, 0.765, 0.5, u), y: cubic(0.49, 0.162, 0.34, 0.5, u), deltaY },
    )
  }
  if (at(21.95)) await click('night')
  await stroke(22.5, 24.25, [0.362, 0.399, 0.522, 0.681], [0.645, 0.266, 0.313, 0.41])
  if (at(24.37)) await leave()
}

async function record(dir) {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--mute-audio', '--force-color-profile=srgb'],
  })
  let encoder
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 1,
      reducedMotion: 'no-preference',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript(installClock, { fps, frames, rate })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Animation.enable')
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.getElementById('loading').hidden, undefined, { polling: 50 })
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    assert.equal(await page.evaluate(() => document.documentElement.dataset.render), 'webgl')
    assert.deepEqual(errors, [])

    encoder = spawn(
      'ffmpeg',
      [
        '-v',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-threads',
        '4',
        '-crf',
        '17',
        '-maxrate',
        '36M',
        '-bufsize',
        '48M',
        '-pix_fmt',
        'yuv420p',
        '-vf',
        'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-colorspace',
        'bt709',
        dir + '/image.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const finished = once(encoder, 'close')
    encoder.stdin.on('error', (error) => errors.push(error.message))
    const started = Date.now()
    for (let i = 0; i < frames; i++) {
      await page.evaluate((i) => window.film.setFrame(i), i)
      await choreography(page, i)
      await page.evaluate(() => window.film.draw())
      if (errors.length) throw new Error(errors.join('\n'))
      const { data } = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 98,
        fromSurface: true,
        captureBeyondViewport: false,
      })
      if (!encoder.stdin.write(Buffer.from(data, 'base64'))) await once(encoder.stdin, 'drain')
      if (i % fps === 0 || i === frames - 1) {
        const state = await page.evaluate(() => ({
          plate: document.getElementById('number').textContent,
          echo: document.getElementById('echo').ariaPressed,
          dark: document.documentElement.classList.contains('dark'),
          close: document.documentElement.classList.contains('close'),
        }))
        const t = i / fps
        assert.equal(state.plate, t < 11.1 ? '01' : t < 18.86 ? '02' : t < 25.06 ? '03' : '04')
        assert.equal(state.dark, t >= 21.95)
        if (t === 5) assert.equal(state.echo, 'true')
        if (t === 16) assert(state.close)
        const elapsed = ((Date.now() - started) / 1000).toFixed(1)
        console.log(i + 1 + '/' + frames + ' frames, ' + elapsed + ' s elapsed')
      }
    }
    encoder.stdin.end()
    const { chunks, peak } = await page.evaluate(() => window.film.mixdown())
    assert(peak > 0.005 && peak < 1, 'Invalid PCM peak ' + peak)
    const samples = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk, 'base64')))
    assert.equal(samples.length, (8 * frames * rate) / fps)
    await writeFile(dir + '/sound.f32', samples)
    assert.equal((await finished)[0], 0, 'Video encoder failed')
    console.log('Peak ' + (20 * Math.log10(peak)).toFixed(2) + ' dBFS')
  } finally {
    if (encoder && encoder.exitCode === null) encoder.kill()
    await browser.close()
  }
}

const ffmpeg = (args) => command('ffmpeg', ['-v', 'error', ...args])
await mkdir('.context/tmp', { recursive: true })
const dir = await mkdtemp('.context/tmp/film-')
try {
  await record(dir)
  const fade = smoke ? 0.05 : 0.88
  const movie = dir + '/complete.mp4'
  ffmpeg([
    '-i',
    dir + '/image.mp4',
    '-f',
    'f32le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    dir + '/sound.f32',
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    '-af',
    'afade=t=out:st=' + (frames / fps - fade) + ':d=' + fade,
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-movflags',
    '+faststart',
    '-metadata',
    'title=MOLT · A living collection',
    movie,
  ])
  const [video, audio] = JSON.parse(
    command('ffprobe', ['-v', 'error', '-of', 'json', '-show_streams', movie]),
  ).streams
  assert.deepEqual(
    [video.codec_name, video.width, video.height, +video.nb_frames, video.avg_frame_rate],
    ['h264', width, height, frames, fps + '/1'],
  )
  assert.deepEqual([audio.codec_name, +audio.sample_rate, audio.channels], ['aac', rate, 2])
  assert(Math.abs(+video.duration - +audio.duration) < 0.025, 'Mismatched track lengths')
  await rename(movie, target)
  console.log('Verified ' + target)
} finally {
  await rm(dir, { recursive: true, force: true })
}
