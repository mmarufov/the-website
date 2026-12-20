// Start the production preview on port 4174, then run from the Fathom project.
//   npm run film                   54.2 s, 1920 × 1200 at 30 fps
//   FPS=60 npm run film            identical choreography at 60 fps
//   npm run film -- --smoke        isolated 1.8 s check with sound
// FILM_URL and FILM_OUT override the web address and output directory.
// Requires installed Chrome, Playwright, ffmpeg with libx264 and AAC, and ffprobe.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { href, endings } from '../src/story.js'
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const smoke = process.argv.includes('--smoke')
const fps = Number(process.env.FPS || 30)
assert([30, 60].includes(fps), 'Use 30 or 60 fps for integral 48 kHz audio blocks')
const frames = Math.round((smoke ? 1.8 : 54.2) * fps)
const width = 1920,
  height = 1200,
  rate = 48000
const url = process.env.FILM_URL || 'http://127.0.0.1:4174/'
const output =
  process.env.FILM_OUT || (existsSync('../.context') ? '../.context/tmp/second' : '.context/tmp/second')
const target = resolve(output, smoke ? 'demo-smoke.mp4' : 'demo.mp4')
const command = (tool, args) =>
  execFileSync(tool, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
command('ffmpeg', ['-version'])
command('ffprobe', ['-version'])

// Execute the released page unchanged. The browser harness substitutes a
// film clock and an offline audio device. All image and note generation,
// control handlers and simulation steps run in the original application.
function installClock({ fps, frames, rate }) {
  localStorage.setItem('fathom.detail', 'high')
  localStorage.setItem('fathom.motion', 'full')
  localStorage.setItem('fathom.level', '80')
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
      // init() rendered frame zero before signaling readiness.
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

// Rest for at least 4.5 seconds at each chapter. The reply and the final
// choice have their own reading time before and after each performance.
const moves = [5.35, 12.4, 19.45, 26.5, 39.65]
const signals = [1.03, 8.88, 15.56, 23.09, 33.55]
const choice = 46.7
const gaze = [
  [0, 0.5, 0.5],
  [4.1, 0.68, 0.37],
  [7.9, 0.41, 0.47],
  [10.7, 0.53, 0.42],
  [14.9, 0.55, 0.54],
  [18.35, 0.39, 0.35],
  [21.8, 0.46, 0.47],
  [25, 0.64, 0.56],
  [29.6, 0.52, 0.38],
  [33.6, 0.35, 0.55],
  [37.9, 0.46, 0.46],
  [42.2, 0.72, 0.31],
  [47.5, 0.59, 0.51],
  [52.6, 0.5, 0.47],
]

async function choreography(page, frame) {
  const at = (t) => frame === Math.round(t * fps)
  const time = frame / fps
  const idx = gaze.findIndex((row) => row[0] > time)
  if (idx > 0) {
    const [a, x, y] = gaze[idx - 1]
    const [b, dx, dy] = gaze[idx]
    const u = ease((time - a) / (b - a))
    await page.mouse.move(width * (x + (dx - x) * u), height * (y + (dy - y) * u))
  }
  // A short track across the kelp with a spring return when the drag ends.
  if (at(8.08)) await page.mouse.down()
  if (at(10.62)) await page.mouse.up()
  if (at(23.84)) await page.keyboard.down('h')
  if (at(26.04)) await page.keyboard.up('h')
  const click = (selector) =>
    page.evaluate((selector) => {
      const el = document.querySelector(selector)
      if (!el || el.hidden || el.disabled || !el.getClientRects().length)
        throw Error('Control unavailable ' + selector)
      el.click()
    }, selector)
  if (at(0.2)) await click('#sound')
  if (signals.some(at)) await click('#signal')
  if (moves.some(at)) await click('#next')
  if (at(choice)) await click('#decisions button.primary')
}

async function verifyFrame(page, t) {
  const state = await page.evaluate(() => ({
    mode: document.documentElement.dataset.render,
    path: location.pathname,
    chapter: Number(document.body.dataset.page),
    settled: document.body.dataset.settled,
    heading: document.querySelector('#copy h1').textContent,
    sound: document.querySelector('#sound').getAttribute('aria-pressed') === 'true',
    canKnock: !!document.querySelector('#decisions button.primary'),
    canRead: !!document.querySelector('#decisions a'),
  }))
  assert.equal(state.mode, 'webgl')
  assert.equal(state.path, href(state.chapter))
  if (t >= 1) assert(state.sound, 'Sound failed to activate')
  const inTransit = moves.some((time) => t >= time - 0.05 && t < time + 2.5)
  if (!inTransit) {
    const id = moves.filter((time) => t > time).length
    assert.equal(state.chapter, id, 'Unexpected chapter at ' + t)
    assert.equal(state.settled, String(id), 'Transition failed to land at ' + t)
  }
  if (t === 32) assert(state.canKnock, 'Missing reply control')
  if (t === 36) assert(!state.canKnock, 'Reply did not land')
  if (t === 44) assert(state.canKnock, 'Missing closing choice')
  if (t >= 48) {
    assert(state.canRead, 'Final performance absent')
    assert.equal(state.heading, endings.add.title, 'Unexpected ending')
  }
  return state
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
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(String(r.status()) + ' ' + r.url())
    })
    await page.addInitScript(installClock, { fps, frames, rate })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Animation.enable')
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 })
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => document.documentElement.dataset.render, undefined, { polling: 50 })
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
        '16',
        '-maxrate',
        '34M',
        '-bufsize',
        '34M',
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
        const state = await verifyFrame(page, i / fps)
        const elapsed = ((Date.now() - started) / 1000).toFixed(1)
        console.log(
          i + 1 + '/' + frames + ' frames, chapter ' + (state.chapter + 1) + ', ' + elapsed + ' s elapsed',
        )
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
await mkdir(output, { recursive: true })
const dir = await mkdtemp(resolve(output, 'film-'))
try {
  await record(dir)
  const fade = smoke ? 0.14 : 1.21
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
    'title=Fathom · Two short, one long',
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
