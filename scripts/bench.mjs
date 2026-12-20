// Start the built preview first. Override URL, DPR and total sample length with
// BENCH_URL, BENCH_DPR and BENCH_SECONDS. BENCH_SMOKE=1 is for unaudited fixtures.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'

const url = new URL(process.env.BENCH_URL || 'http://127.0.0.1:4173/')
url.searchParams.set('bench', '1')
const smoke = process.env.BENCH_SMOKE === '1'
const seconds = Number(process.env.BENCH_SECONDS || 60)
if (!Number.isFinite(seconds) || seconds < 6) throw Error('BENCH_SECONDS must be >= 6')
const viewport = { width: 1440, height: 900 }
const dpr = Number(process.env.BENCH_DPR || 1)
const shell = process.env.BENCH_SHELL === '1'
const browser = await chromium.launch(
  shell
    ? { headless: true, args: ['--enable-gpu'] }
    : { channel: 'chrome', headless: true, args: ['--enable-automation'] },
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
    if (context instanceof WebGL2RenderingContext) contexts.add(context)
    return context
  }
  const proto = WebGL2RenderingContext.prototype
  for (const key of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const original = proto[key]
    proto[key] = function (...args) {
      if (this === gl) data.draws++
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
    const area = (c) => c.canvas.width * c.canvas.height
    gl = [...contexts].filter((c) => c.canvas.isConnected).sort((a, b) => area(b) - area(a))[0]
    if (!gl) throw Error('No WebGL2 canvas found')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    data.renderer = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
    data.timerExtension = !!ext
  }
  data.phase = (name) => {
    lastTime = null
    data.active = name
    if (name) data.phases[name] = { intervals: [], gpu: [], render: [], start: performance.now() }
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
  const stock = shell ? await chromium.launch({ channel: 'chrome', args: ['--enable-automation'] }) : browser
  const cdp = await stock.newBrowserCDPSession()
  const executable = (await cdp.send('Browser.getBrowserCommandLine')).arguments[0]
  if (shell) await stock.close()
  const profile = await mkdtemp(resolve('.context/tmp/bench-chrome-'))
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
          expression: 'window.probeLifecycle && ({...probeLifecycle, visibility:document.visibilityState})',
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

async function run() {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dpr })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable')
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()])
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  const blankRafFps = await page.evaluate(async () => {
    const stamps = []
    for (let i = 0; i < 61; i++) stamps.push(await new Promise(requestAnimationFrame))
    return 60000 / (stamps.at(-1) - stamps[0])
  })
  await page.addInitScript(installProbe)
  async function start() {
    await page.goto(url.href, { waitUntil: 'load' })
    if (!smoke)
      await page.waitForFunction(() =>
        ['molt-frame', 'molt-interactive'].every((name) => performance.getEntriesByName(name).length),
      )
    await page.evaluate(() => document.fonts.ready.then(() => true))
    await page.waitForTimeout(1000)
    return page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0]
      const resources = performance.getEntriesByType('resource')
      const mark = (key) => performance.getEntriesByName(key)[0]?.startTime ?? null
      return {
        responseStartMs: nav.responseStart,
        loadMs: nav.loadEventEnd,
        firstContentfulPaintMs: mark('first-contentful-paint'),
        firstFrameMs: mark('molt-frame'),
        interactiveMs: mark('molt-interactive'),
        transferBytes: [nav, ...resources].reduce((s, e) => s + e.transferSize, 0),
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
  await page.evaluate(() => window.__probe.init())
  const metrics = async () =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
  const samples = []
  async function snapshot(label) {
    const info = await page.evaluate(() => ({
      t: performance.now(),
      hash: location.hash,
      visibility: document.visibilityState,
      elements: document.getElementsByTagName('*').length,
      stats: window.__moltStats ?? null,
      canvases: [...document.querySelectorAll('canvas')].map((c) => [c.width, c.height]),
    }))
    const m = await metrics()
    samples.push({
      label,
      ...info,
      heapMiB: round(m.JSHeapUsedSize / 1048576),
      nodes: m.Nodes,
      listeners: m.JSEventListeners,
      arrayBuffers: m.ArrayBufferContents,
    })
  }
  await cdp.send('HeapProfiler.collectGarbage')
  await snapshot('baseline after GC')
  const cpu = {}
  async function phase(name, duration, action) {
    await page.evaluate((name) => window.__probe.phase(name), name)
    const before = await metrics()
    const startTime = performance.now()
    const end = startTime + duration
    let nextSample = startTime + 5000
    let nextAction = startTime
    let attempts = 0
    while (performance.now() < end) {
      if (performance.now() >= nextSample) {
        await snapshot(name)
        nextSample += 5000
      }
      if (action && performance.now() >= nextAction) {
        nextAction = performance.now() + (name === 'navigation' ? 3000 : 1050)
        await action(attempts++)
      } else await page.waitForTimeout(30)
    }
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
      mainThreadCpuPercent: round((delta('ThreadTime') / delta('Timestamp')) * 100),
    }
    await snapshot(name + ' end')
  }
  await phase('idle', seconds * 200)
  await phase('drag', seconds * 400, async (i) => {
    const dir = i % 2 ? 1 : -1
    const x = viewport.width / 2,
      y = viewport.height / 2
    await page.mouse.move(x - 340 * dir, y)
    await page.mouse.down()
    for (let j = 1; j <= 36; j++) {
      await page.mouse.move(x + 340 * dir * (j / 18 - 1), y + 135 * Math.sin((j * Math.PI) / 18))
    }
    await page.mouse.up()
  })
  await phase('navigation', seconds * 400, () => page.keyboard.press('ArrowRight'))
  await page.waitForTimeout(800)
  await cdp.send('HeapProfiler.collectGarbage')
  await snapshot('settled after GC')
  const data = await page.evaluate(() => JSON.parse(JSON.stringify(window.__probe)))
  const summaries = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, distribution(v)]))
  for (const load of [cold, warm]) load.shaderCalls = summaries(load.shaderCalls)
  const phases = {}
  for (const [key, { intervals, gpu, render, start }] of Object.entries(data.phases)) {
    phases[key] = {
      ...cpu[key],
      startMs: start,
      rafMs: distribution(intervals),
      renderCallbackMs: distribution(render),
      gpuMs: distribution(gpu),
      rafFps: round((1000 * intervals.length) / sum(intervals)),
      renderCallbacksPerSecond: round((1000 * render.length) / cpu[key].durationMs),
      framesOver20ms: intervals.filter((ms) => ms > 20).length,
      framesOver34ms: intervals.filter((ms) => ms > 34).length,
    }
  }
  if (/swiftshader|llvmpipe|software/i.test(data.renderer)) errors.push('Software renderer')
  if (!data.draws) errors.push('No GL draws observed')
  if (data.visibility.some((v) => v.state !== 'visible')) errors.push('Page visibility changed')
  if (!smoke && !samples.some((s) => s.stats)) errors.push('Missing window.__moltStats')
  await mkdir('.context/tmp', { recursive: true })
  const lifecycle = await checkLifecycle().catch((e) => ({ passed: false, error: String(e) }))
  if (!lifecycle.passed) errors.push('Tab freeze or resume failed')
  const report = {
    fixture: smoke,
    dateUtc: new Date().toISOString(),
    url: url.href,
    viewport,
    dpr,
    engine: shell ? 'Playwright Chromium headless shell (enable-gpu)' : 'Chrome headless',
    blankRafFps,
    lifecycleEngine: 'Chrome headless',
    chromeHeadless: browser.version(),
    renderer: data.renderer,
    cold,
    warm,
    phases,
    samples,
    visibility: data.visibility,
    warmDocumentLongTasks: data.longTasks,
    eventToDrawCallbackEndMs: summaries(data.input),
    eventTimingAtLeast16ms: summaries(data.events),
    timerExtension: data.timerExtension,
    gpuDisjointCount: data.disjoint,
    gpuZeroResults: data.droppedQueries,
    lifecycle,
    errors,
    notes: [
      'Fresh browser profile then same-context navigation via about:blank. OS caches and GPU driver caches uncontrolled.',
      'Start marks are app-defined. Shader calls measure JS blocking only. GPU time samples GL work inside every 30th RAF draw callback.',
      'FPS counts RAF intervals. Draw callback rate counts callbacks issuing GL draws, which may differ from presented frames.',
      'Input latency measures synthetic event timestamp to first following GL draw callback completion, excluding presentation. Event Timing entries are thresholded and rounded by Chrome.',
      'CDP CPU counters are for the renderer process and main thread. V8 heap includes the probe buffers. GC runs outside the timed workloads.',
    ],
  }
  const path = smoke ? '.context/tmp/perf-smoke.json' : '.context/tmp/perf.json'
  await writeFile(path, JSON.stringify(report, null, 2) + '\n')
  console.log(path, report.renderer)
  console.table(
    Object.entries(phases).map(([phase, p]) => ({
      phase,
      fps: p.rafFps,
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
