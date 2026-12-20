// Run against the standalone production preview. BENCH_SHELL=1 selects
// Playwright Chromium. BENCH_CYCLES=2 also times the journey in reverse.
// BENCH_SMOKE=1 shortens idle and drag just for local harness checks.
import { existsSync } from 'node:fs'
import { href } from '../src/story.js'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'

const out =
  process.env.BENCH_OUT || (existsSync('../.context') ? '../.context/tmp/second' : '.context/tmp/second')
await mkdir(out, { recursive: true })
const url = new URL(process.env.BENCH_URL || 'http://127.0.0.1:4174/')

const smoke = process.env.BENCH_SMOKE === '1'
const cycles = Number(process.env.BENCH_CYCLES || 1)
if (!Number.isInteger(cycles) || cycles < 1) throw Error('Invalid cycle count')
const sound = process.env.BENCH_AUDIO === '1'
const viewport = { width: 1440, height: 900 }
const dpr = Number(process.env.BENCH_DPR || 2)
const shell = process.env.BENCH_SHELL === '1'
const browser = await chromium.launch(
  shell
    ? { headless: true, args: ['--enable-gpu', '--mute-audio'] }
    : { channel: 'chrome', headless: true, args: ['--enable-automation', '--mute-audio'] },
)
const round = (x) => Math.round(100 * x) / 100
const sum = (arr) => arr.reduce((a, b) => a + b, 0)
function distribution(arr) {
  if (!arr.length) return { samples: 0 }
  const sorted = [...arr].sort((a, b) => a - b)
  const percentile = (p) => round(sorted[Math.ceil(sorted.length * p) - 1])
  return {
    samples: arr.length,
    mean: round(sum(arr) / arr.length),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: percentile(1),
  }
}

// The in-page probe keeps its own RAF loop independent of the site's callbacks.
// Sampling one app frame in 30 avoids querying the GPU on the hot path each frame.
function installProbe() {
  const raf = window.requestAnimationFrame.bind(window)
  const data = (window.__probe = {
    phases: {},
    visibility: [],
    longTasks: [],
    shaderCalls: {},
    draws: 0,
    disjoint: 0,
    droppedQueries: 0,
    input: {},
    events: {},
    active: null,
    firstDrawMs: null,
    recovery: [],
  })
  const recordVisibility = () =>
    data.visibility.push({ t: performance.now(), state: document.visibilityState })
  recordVisibility()
  document.addEventListener('visibilitychange', recordVisibility)
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) data.longTasks.push({ t: e.startTime, duration: e.duration })
  }).observe({ type: 'longtask', buffered: true })
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.interactionId && data.active) (data.events[e.name] ||= []).push(e.duration)
    }
  }).observe({ type: 'event', buffered: true, durationThreshold: 16 })

  let gl,
    ext,
    queue = [],
    pending = [],
    lastTime,
    frame = 0,
    lastSample = -1
  const contexts = new Set()
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const context = getContext.apply(this, args)
    if (this.id === 'ocean' && context instanceof WebGL2RenderingContext) {
      if (!contexts.has(context)) {
        this.addEventListener('webglcontextlost', () =>
          data.recovery.push({ event: 'lost', t: performance.now(), draws: data.draws }),
        )
        this.addEventListener('webglcontextrestored', () =>
          data.recovery.push({ event: 'restored', t: performance.now(), draws: data.draws }),
        )
        contexts.add(context)
      }
      gl = context
    }
    return context
  }
  const proto = WebGL2RenderingContext.prototype
  for (const key of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const original = proto[key]
    proto[key] = function (...args) {
      if (this === gl) {
        data.draws++
        data.firstDrawMs ??= performance.now()
      }
      return original.apply(this, args)
    }
  }
  for (const key of ['compileShader', 'linkProgram', 'getProgramInfoLog', 'getShaderInfoLog']) {
    const original = proto[key]
    proto[key] = function (...args) {
      const t = performance.now()
      const result = original.apply(this, args)
      ;(data.shaderCalls[key] ||= []).push(performance.now() - t)
      return result
    }
  }
  data.init = () => {
    if (!gl) throw Error('No WebGL2 canvas found')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    data.renderer = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    data.timerExtension = !!ext
  }
  data.phase = (name) => {
    lastTime = null
    data.active = name
    if (name)
      data.phases[name] = {
        intervals: [],
        gpu: [],
        render: [],
        calls: [],
        scale: [],
        start: performance.now(),
      }
  }
  function observe(time) {
    if (data.active && lastTime != null) data.phases[data.active].intervals.push(time - lastTime)
    lastTime = time
    frame++
    if (queue.length && frame - queue[0].frame >= 3) {
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        data.disjoint++
        for (const q of queue) gl.deleteQuery(q.id)
        queue = []
      }
      while (queue.length && gl.getQueryParameter(queue[0].id, gl.QUERY_RESULT_AVAILABLE)) {
        const q = queue.shift()
        const ns = gl.getQueryParameter(q.id, gl.QUERY_RESULT)
        if (ns > 0) q.phase.gpu.push(ns / 1e6)
        else data.droppedQueries++
        gl.deleteQuery(q.id)
      }
    }
    raf(observe)
  }
  raf(observe)
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'keydown']) {
    addEventListener(
      type,
      (e) => {
        if (data.active) pending.push([type, e.timeStamp])
      },
      true,
    )
  }
  window.requestAnimationFrame = (callback) =>
    raf((time) => {
      if (!data.active) return callback(time)
      const phase = data.phases[data.active]
      const sample = ext && frame % 30 === 0 && lastSample !== frame && queue.length < 4
      const id = sample && gl.createQuery()
      if (id) gl.beginQuery(ext.TIME_ELAPSED_EXT, id)
      const before = data.draws
      const start = performance.now()
      try {
        callback(time)
      } finally {
        const end = performance.now()
        if (id) gl.endQuery(ext.TIME_ELAPSED_EXT)
        if (data.draws !== before) {
          phase.render.push(end - start)
          phase.calls.push(data.draws - before)
          const scale = Math.round((gl.canvas.width / innerWidth) * 100) / 100
          if (phase.scale.at(-1)?.value !== scale) phase.scale.push({ t: end, value: scale })
          for (const [type, timestamp] of pending) (data.input[type] ||= []).push(end - timestamp)
          pending = []
          if (id) {
            lastSample = frame
            queue.push({ id, frame, phase })
          }
        } else if (id) gl.deleteQuery(id)
      }
    })
}

// Playwright forces foreground focus. Use the same Chrome binary with a private
// debugging pipe and a fresh temporary profile so visibility events are genuine.
async function checkLifecycle() {
  // The headless shell has no conventional tab strip. Validate freezing
  // using the installed full Chrome browser in either timing mode.
  const stock = shell
    ? await chromium.launch({ channel: 'chrome', args: ['--enable-automation', '--mute-audio'] })
    : browser
  const cdp = await stock.newBrowserCDPSession()
  const executable = (await cdp.send('Browser.getBrowserCommandLine')).arguments[0]
  if (shell) await stock.close()
  const profile = await mkdtemp(resolve(out, 'profile-'))
  const child = spawn(
    executable,
    [
      '--headless',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--remote-debugging-pipe',
      '--user-data-dir=' + profile,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
  )
  const closed = new Promise((resolve) => child.on('close', resolve))
  let sessionId,
    buffer = '',
    id = 0
  const requests = new Map()
  child.stdio[4].setEncoding('utf8').on('data', (chunk) => {
    const messages = (buffer + chunk).split('\0')
    buffer = messages.pop()
    for (const message of messages) {
      const response = JSON.parse(message)
      requests.get(response.id)?.(response)
      requests.delete(response.id)
    }
  })
  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('CDP timeout ' + method)), 10000)
      requests.set(++id, (response) => {
        clearTimeout(timer)
        if (response.error) reject(Error(response.error.message))
        else resolve(response.result)
      })
      const scope = method.startsWith('Target.') ? undefined : sessionId
      child.stdio[3].write(JSON.stringify({ id, method, params, sessionId: scope }) + '\0')
    })
  }
  try {
    const page = await send('Target.createTarget', { url: 'about:blank' })
    sessionId = (await send('Target.attachToTarget', { ...page, flatten: true })).sessionId
    await send('Page.enable')
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
      window.probeLifecycle = { draws: 0, events: [] }
      for (const type of ['freeze','resume','visibilitychange']) {
        document.addEventListener(type, () => probeLifecycle.events.push({
          state: type === 'visibilitychange' ? document.visibilityState : type,
          t: performance.now(), draws: probeLifecycle.draws
        }))
      }
      const proto = WebGL2RenderingContext.prototype
      for (const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']) {
        const original = proto[key]
        proto[key] = function (...args) {
          probeLifecycle.draws++
          return original.apply(this, args)
        }
      }
    `,
    })
    await send('Page.navigate', { url: url.href })
    const read = async () =>
      (
        await send('Runtime.evaluate', {
          expression:
            'window.probeLifecycle && ({...probeLifecycle, visibility:document.visibilityState,origin:performance.timeOrigin})',
          returnByValue: true,
        })
      ).result.value
    const deadline = performance.now() + 15000
    while (!(await read())?.draws && performance.now() < deadline) await wait(100)
    await wait(800)
    const before = await read()
    if (!before?.draws) throw Error('No GL draws before tab switch')
    const cover = await send('Target.createTarget', { url: 'about:blank' })
    await send('Target.activateTarget', cover)
    await wait(300)
    await send('Page.setWebLifecycleState', { state: 'frozen' })
    await wait(200)
    const frozen = await read()
    await wait(750)
    const hidden = await read()
    await send('Page.setWebLifecycleState', { state: 'active' })
    await send('Target.activateTarget', page)
    await wait(800)
    const after = await read()
    if (after.origin !== before.origin)
      throw Error(
        'Tab reloaded during freeze. Run this probe against the production preview, as Vite hot reload can reconnect on resume.',
      )
    const passed =
      before.visibility === 'visible' &&
      frozen.visibility === 'hidden' &&
      frozen.draws === hidden.draws &&
      after.draws > hidden.draws &&
      after.visibility === 'visible' &&
      after.events
        .map((e) => e.state)
        .join(',')
        .includes('hidden,freeze,resume,visible')
    return {
      passed,
      events: after.events,
      drawsWhileFrozen: hidden.draws - frozen.draws,
      drawsAfterResume: after.draws - hidden.draws,
    }
  } finally {
    child.kill()
    await closed
    await rm(profile, { recursive: true, force: true })
  }
}

async function loseContext(page) {
  // Deliberately outside the frame timing window. Measure the first fresh draw,
  // allowing a fallback view to be distinguished from a restored context.
  const supported = await page.evaluate(() => {
    const canvas = document.getElementById('ocean')
    const gl = canvas.getContext('webgl2')
    window.__loss = gl?.getExtension('WEBGL_lose_context')
    if (!window.__loss) return false
    window.__loss.loseContext()
    return true
  })
  if (!supported) return { supported }
  await page.waitForFunction(() => window.__probe.recovery.some((e) => e.event === 'lost'), null, {
    timeout: 4000,
  })
  await page.waitForTimeout(420)
  const before = await page.evaluate(() => {
    const p = window.__probe
    const obj = { mode: document.documentElement.dataset.render, draws: p.draws, t: performance.now() }
    window.__loss.restoreContext()
    return obj
  })
  await page.waitForFunction(
    (n) =>
      window.__probe.recovery.some((e) => e.event === 'restored') &&
      window.__probe.draws > n &&
      document.documentElement.dataset.render === 'webgl',
    before.draws,
    { timeout: 9000 },
  )
  const after = await page.evaluate(() => ({
    mode: document.documentElement.dataset.render,
    t: performance.now(),
    draws: window.__probe.draws,
    events: window.__probe.recovery,
  }))
  await page.locator('#signal').click({ timeout: 3000 })
  await page.waitForTimeout(300)
  const freshDraws = (await page.evaluate(() => window.__probe.draws)) - after.draws
  return {
    supported,
    passed: freshDraws > 0,
    before,
    after,
    restoredWithinMs: round(after.t - before.t),
    drawsAfterSignal: freshDraws,
  }
}

async function run() {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dpr })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const errors = []
  const warnings = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (msg.type() === 'warning' && warnings.length < 30) warnings.push(msg.text())
  })
  const blankRafFps = await page.evaluate(async () => {
    const stamps = []
    for (let i = 0; i < 61; i++) stamps.push(await new Promise(requestAnimationFrame))
    return 60000 / (stamps.at(-1) - stamps[0])
  })
  await page.addInitScript(installProbe)
  const start = async () => {
    await page.goto(url.href, { waitUntil: 'load' })
    await page.waitForFunction(
      () => document.documentElement.dataset.render === 'webgl' && window.__probe.firstDrawMs !== null,
    )
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await page.waitForTimeout(1100)
    return page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0]
      const resources = performance.getEntriesByType('resource')
      const read = (name) => performance.getEntriesByName(name)[0]?.startTime ?? null
      return {
        responseStartMs: nav.responseStart,
        loadMs: nav.loadEventEnd,
        firstContentfulPaintMs: read('first-contentful-paint'),
        firstDrawMs: window.__probe.firstDrawMs,
        firstFrameMs: read('scene-ready'),
        interactiveMs: read('controls-ready'),
        transferBytes: [nav, ...resources].reduce((s, r) => s + r.transferSize, 0),
        resources: resources.length,
        zeroTransferResources: resources.filter((r) => r.transferSize === 0 && r.decodedBodySize > 0).length,
        longTasks: window.__probe.longTasks,
        shaderCalls: window.__probe.shaderCalls,
      }
    })
  }
  const cold = await start()
  await page.goto('about:blank')
  const warm = await start()
  if (!smoke && [cold, warm].some((r) => r.firstFrameMs == null || r.interactiveMs == null))
    errors.push('Missing application timing marks')
  await page.evaluate(() => window.__probe.init())
  let audioContext
  if (sound) {
    cdp.on('WebAudio.contextCreated', ({ context }) => (audioContext = context.contextId))
    await cdp.send('WebAudio.enable')
    await page.locator('#sound').click()
    await page.waitForFunction(() => document.querySelector('#sound').getAttribute('aria-pressed') === 'true')
  }
  const metrics = async () =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
  const samples = []
  async function snapshot(label) {
    const info = await page.evaluate(() => ({
      t: performance.now(),
      path: location.pathname,
      chapter: document.body.dataset.page,
      mode: document.documentElement.dataset.render,
      visibility: document.visibilityState,
      elements: document.getElementsByTagName('*').length,
      draws: window.__probe.draws,
      canvas: [document.querySelector('#ocean').width, document.querySelector('#ocean').height],
    }))
    const m = await metrics()
    const audioStats = audioContext
      ? (await cdp.send('WebAudio.getRealtimeData', { contextId: audioContext })).realtimeData
      : null
    samples.push({
      label,
      ...info,
      heapMiB: round(m.JSHeapUsedSize / 1048576),
      nodes: m.Nodes,
      listeners: m.JSEventListeners,
      arrayBuffers: m.ArrayBufferContents,
      audioStats,
    })
  }
  await cdp.send('HeapProfiler.collectGarbage')
  await snapshot('baseline after GC')
  const cpu = {}
  async function phase(name, action) {
    await page.evaluate((name) => window.__probe.phase(name), name)
    const before = await metrics()
    const attempts = await action()
    const after = await metrics()
    await page.evaluate(() => window.__probe.phase(null))
    const delta = (key) => round((after[key] - before[key]) * 1000)
    cpu[name] = {
      durationMs: delta('Timestamp'),
      attempts,
      rendererProcessCpuMs: delta('ProcessTime'),
      mainThreadCpuMs: delta('ThreadTime'),
      taskWallMs: delta('TaskDuration'),
      scriptWallMs: delta('ScriptDuration'),
      mainThreadCpuPercent: round((100 * delta('ThreadTime')) / delta('Timestamp')),
    }
    await snapshot(name + ' end')
  }
  await phase('idle', async () => {
    await page.waitForTimeout(smoke ? 1250 : 8000)
    return 0
  })
  await phase('drag', async () => {
    let attempts = 0
    const end = performance.now() + (smoke ? 1500 : 10000)
    while (performance.now() < end) {
      const direction = attempts++ % 2 === 0 ? 1 : -1
      const x = viewport.width / 2,
        y = viewport.height / 2
      const start = performance.now()
      await page.mouse.move(x - 300 * direction, y)
      await page.mouse.down()
      for (let j = 1; j <= 28; j++) {
        await page.mouse.move(x + 300 * direction * (j / 14 - 1), y + 72 * Math.sin((j * Math.PI) / 14))
      }
      await page.mouse.up()
      await page.waitForTimeout(Math.max(0, 1000 + start - performance.now()))
    }
    return attempts
  })
  const routes = []
  await phase('navigation', async () => {
    for (let k = 0; k < cycles; k++) {
      for (let j = 1; j <= 5; j++) {
        const forward = k % 2 === 0
        const id = forward ? j : 5 - j
        if (forward && id === 5) {
          await page.locator('#signal').click()
          await page.waitForTimeout(3650)
          await snapshot('answer')
        }
        const t = performance.now()
        if (forward) await page.locator('#next').click({ timeout: 4500 })
        else await page.evaluate(() => history.back())
        await page.waitForFunction(
          ({ id, path }) =>
            document.body.dataset.page === String(id) &&
            document.body.dataset.settled === String(id) &&
            location.pathname === path,
          { id, path: href(id) },
          { timeout: 7500 },
        )
        routes.push({ chapter: id, path: href(id), settledAfterMs: round(performance.now() - t) })
        await page.waitForTimeout(Math.max(350, 3100 + t - performance.now()))
        await snapshot('chapter ' + id)
      }
    }
    return routes.length
  })
  await page.waitForTimeout(700)
  await cdp.send('HeapProfiler.collectGarbage')
  await snapshot('settled after GC')
  const data = await page.evaluate(() => JSON.parse(JSON.stringify(window.__probe)))
  const summaries = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, distribution(v)]))
  for (const load of [cold, warm]) load.shaderCalls = summaries(load.shaderCalls)
  const phases = {}
  for (const [key, { intervals, gpu, render, start, calls, scale }] of Object.entries(data.phases)) {
    phases[key] = {
      ...cpu[key],
      startMs: start,
      rafMs: distribution(intervals),
      renderCallbackMs: distribution(render),
      gpuMs: distribution(gpu),
      drawCalls: distribution(calls),
      canvasScale: scale,
      rafFps: round((1000 * intervals.length) / sum(intervals)),
      renderCallbacksPerSecond: round((1000 * render.length) / cpu[key].durationMs),
      framesOver20ms: intervals.filter((ms) => ms > 20).length,
      framesOver34ms: intervals.filter((ms) => ms > 34).length,
      framesOver50ms: intervals.filter((ms) => ms > 50).length,
    }
    if (!render.length) errors.push('No drawing in ' + key)
  }
  if (Object.keys(phases).length !== 3) errors.push('A transition replaced the benchmark document')
  if (/swiftshader|llvmpipe|software/i.test(data.renderer)) errors.push('Software renderer')
  if (data.visibility.some((v) => v.state !== 'visible')) errors.push('Page visibility changed')
  const failure = (e) => ({ passed: false, error: String(e) })
  const recovery = await loseContext(page).catch(failure)
  if (recovery.passed === false) errors.push('Context recovery failed')
  await page.close()
  const lifecycle = await checkLifecycle().catch(failure)
  if (!lifecycle.passed) errors.push('Tab freeze or resume failed')
  const report = {
    smoke,
    dateUtc: new Date().toISOString(),
    url: url.href,
    viewport,
    dpr,
    cycles,
    sound,
    engine: shell ? 'Playwright Chromium headless shell (enable-gpu)' : 'Chrome headless',
    blankRafFps,
    lifecycleEngine: 'Chrome headless',
    browserVersion: browser.version(),
    renderer: data.renderer,
    cold,
    warm,
    phases,
    routes,
    samples,
    visibility: data.visibility,
    warmDocumentLongTasks: data.longTasks,
    eventToDrawCallbackEndMs: summaries(data.input),
    eventTimingAtLeast16ms: summaries(data.events),
    timerExtension: data.timerExtension,
    gpuDisjointCount: data.disjoint,
    gpuZeroResults: data.droppedQueries,
    recovery,
    lifecycle,
    errors,
    warnings,
    notes: [
      'Fresh browser profile then same-context navigation via about:blank. OS and GPU caches uncontrolled.',
      'The site marks scene-ready and controls-ready. Shader calls measure JS blocking only. GPU queries sample GL work inside every thirtieth RAF draw callback.',
      'FPS counts RAF intervals. Draw callback rate counts callbacks issuing GL draws. These do not measure physical presentation.',
      'Input latency runs from a synthetic event timestamp through the first subsequent GL draw callback. Event Timing durations are thresholded by Chrome.',
      'CDP CPU counters describe the renderer and main thread. The JS heap includes probe data. Collection runs outside the three phases.',
      'Forward passes use Next and send a signal in chapter five. Reverse passes use browser Back. Route times end at the URL and settled chapter marker.',
      'Canvas scale is backing width divided by CSS viewport width. A separate headless Chrome process checks tab visibility.',
    ],
  }
  const name = (shell ? 'chromium' : 'chrome') + (smoke ? '-smoke' : '') + (sound ? '-audio' : '')
  const path = resolve(out, name + '.json')
  await writeFile(path, JSON.stringify(report, null, 2) + '\n')
  console.log(path, report.renderer)
  console.table(
    Object.entries(phases).map(([phase, p]) => ({
      phase,
      fps: p.rafFps,
      draws: p.renderCallbacksPerSecond,
      p95: p.rafMs.p95,
      gpuMedian: p.gpuMs.p50,
      cpu: p.mainThreadCpuPercent,
    })),
  )
  if (errors.length) throw Error(JSON.stringify(errors))
}
try {
  await run()
} finally {
  await browser.close()
}
