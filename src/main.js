import { pack, unpack } from './score.js'
import { Soundscape } from './audio.js'
import { load, Stage } from './stage.js'

const $ = (id) => document.getElementById(id)
const root = document.documentElement
const dialog = document.querySelector('dialog')
let canvas = $('stage')
const sound = new Soundscape()
const specimens = [
  [
    'Emberwing',
    'A fire that learned to fly. Its four false eyes open in the last hour of daylight.',
    'M0 0Q11 -17 32 -18L28 -6Q26 -1 21 1Q20 9 13 12L11 20L8 15Q2 14 0 0',
  ],
  [
    'Blue Hour',
    'It keeps a sliver of twilight under each scale. At noon the wings still remember the dusk.',
    'M0 0Q15 -26 27 -18Q36 -13 23 0Q20 17 8 16Q2 16 0 0',
  ],
  [
    'Moonveil',
    'The two long tails trail behind it like loose threads. Pull one and the night begins to unravel.',
    'M0 0Q22 -21 34 -8L21 1L12 12Q17 23 12 26Q12 19 6 13Q1 9 0 0',
  ],
  [
    'Rose Ash',
    'It sleeps in the hollow of a spent flower. In flight the wings smell faintly of smoke.',
    'M0 0Q22 -30 34 -5L31 -6L22 1Q26 16 10 15Q1 13 0 0',
  ],
  [
    'Solstice',
    'Between one heartbeat and the next, all four voices meet. A fifth wakes in the space between them.',
    'M0 0Q18 -20 32 -20L28 -9L29 -4L22 0L15 12L10 18L6 12Q0 10 0 0',
  ],
]
const slug = (i) => specimens[i][0].toLowerCase().replace(' ', '-')
const storage = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('molt:' + k) ?? 'null') ?? d
    } catch {
      return d
    }
  },
  put(k, v) {
    try {
      localStorage.setItem('molt:' + k, JSON.stringify(v))
    } catch {}
  },
}
let unlocked = !!storage.get('solstice', false)
if (location.hash.startsWith('#solstice~') && shareData().length) unlocked = true
let visited = storage.get('seen', 0) | 0
function count() {
  return unlocked ? 5 : 4
}
function shareData() {
  return unpack(location.hash.split('~')[1] ?? '')
}
function route() {
  const key = location.hash.split('~')[0]
  // A personal invitation to the hidden plate can be opened without
  // modifying the saved discoveries of the recipient.
  return Math.max(
    0,
    specimens.findIndex((_, i) => i < count() && '#' + slug(i) === key),
  )
}
function unlink() {
  if (location.hash.includes('~')) history.replaceState(null, '', '#' + slug(current))
}
async function copyLink() {
  const code = pack(echo)
  if (!code) return
  const url = location.href.split('#')[0] + '#' + slug(current) + '~' + code
  try {
    await navigator.clipboard.writeText(url)
    dialog.close()
    notice(
      location.hostname === 'localhost' || location.hostname === '127.0.0.1'
        ? 'Local echo link copied'
        : 'Echo link copied',
    )
  } catch {
    const field = $('shareUrl')
    field.hidden = false
    field.value = url
    field.focus()
    field.select()
  }
}
const limit = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const prefers = matchMedia('(prefers-reduced-motion: reduce)')
let stage,
  flat = false,
  lost = false,
  current = route(),
  wanted = current,
  loading = false,
  travelTime = 0
let down = false,
  elapsed = 0,
  startedAt = 0,
  lastMove = 0,
  pressed = 0,
  centered = false,
  lastHit = -2,
  totalTurn = 0,
  lastAngle = 0
let echo = [],
  playing = false,
  replayStart = 0,
  loopIndex = -1,
  glowAt = -10,
  keyboard = false
const s = {
  time: 0,
  nx: 0,
  ny: 0,
  x: 0,
  y: 0,
  away: true,
  zoom: 1,
  vx: 0,
  vy: 0,
  hx: 0,
  hy: 0,
  beat: 0,
  travel: 0,
  intro: 1,
  quiet: false,
  force: 0,
  radius: 100,
  ink: 0,
  erase: 0,
  glow: 0,
}
let noticeTimeout
function notice(text) {
  $('toast').textContent = text
  $('toast').classList.add('visible')
  clearTimeout(noticeTimeout)
  noticeTimeout = setTimeout(() => $('toast').classList.remove('visible'), 2400)
}
const setPref = (id, active) => {
  $(id).setAttribute('aria-pressed', active)
  $(id).firstElementChild.textContent = active ? 'On' : 'Off'
  storage.put(id, active)
}
function dark(active) {
  root.classList.toggle('dark', active)
  document.querySelector('meta[name="theme-color"]').content = active ? '#171617' : '#eeece5'
  setPref('night', active)
}
function paint(active) {
  s.ink = +active
  s.erase = 1
  setPref('stain', active)
}
function motion() {
  const m = $('motion').value
  s.quiet = m === 'Reduced' || (m === 'System' && prefers.matches)
  root.classList.toggle('quiet', s.quiet)
  storage.put('motion', m)
}
function settings() {
  dark(!!storage.get('night', false))
  paint(!!storage.get('stain', false))
  for (let id of ['quality', 'motion']) {
    const el = $(id),
      saved = storage.get(id, '')
    if ([...el.options].some((x) => x.value === saved)) el.value = saved
  }
  motion()
  $('volume').value = storage.get('volume', 70)
  sound.volume($('volume').value / 100)
  prefers.addEventListener('change', motion)
  $('motion').onchange = motion
  $('quality').onchange = () => {
    if (stage) {
      stage.quality = $('quality').value
      stage.resize()
    }
    storage.put('quality', $('quality').value)
  }
  $('volume').oninput = () => {
    const value = Number($('volume').value)
    sound.volume(value / 100)
    storage.put('volume', value)
    if (!sound.active && value) toggleAudio(true)
  }
  $('night').onclick = () => dark(!root.classList.contains('dark'))
  $('stain').onclick = () => paint(!s.ink)
  $('sound').onclick = () => toggleAudio(!sound.active)
  $('menu').onclick = () => {
    cancel()
    dialog.showModal()
  }
  $('close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.clientX < dialog.getBoundingClientRect().left) dialog.close()
  }
  document.addEventListener('pointerover', (e) => {
    if (e.target.closest('button') && !e.relatedTarget?.closest?.('button')) sound.hover()
  })
}
async function toggleAudio(on) {
  if (on && Number($('volume').value) === 0) {
    $('volume').value = 70
    sound.volume(0.7)
    storage.put('volume', 70)
  }
  const active = await sound.enable(on)
  $('sound').setAttribute('aria-pressed', active)
  $('soundLabel').textContent = active ? 'Sound on' : 'Sound off'
  if (on && !active) notice('Sound unavailable')
}
function index() {
  for (let el of [$('species'), $('collection')]) {
    el.replaceChildren()
    specimens.slice(0, count()).forEach(([name, , path], i) => {
      const link = document.createElement('button')
      link.title = name
      link.className = 'species'
      link.setAttribute('aria-label', name)
      link.innerHTML =
        '<svg viewBox="-37 -26 74 52" aria-hidden="true"><path d="' +
        path +
        '"/><path transform="scale(-1 1)" d="' +
        path +
        '"/><ellipse cy="1" rx="2" ry="10"/><path d="M0 -6l-7 -7 7 5 7 -5Z"/></svg>'
      link.onclick = () => {
        dialog.close()
        go(i)
      }
      el.append(link)
    })
  }
}
function caption(id) {
  $('number').textContent = '0' + (id + 1)
  $('total').textContent = '0' + count()
  $('name').textContent = specimens[id][0]
  $('note').textContent = specimens[id][1]
  $('clue').textContent = unlocked
    ? 'A fifth voice joined the collection.'
    : 'Visit all four specimens. Then rest a finger on the heart.'
  if (!s.quiet)
    $('name').animate(
      [
        { opacity: 0, transform: 'translateY(9px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 470 },
    )
  for (const el of [$('species'), $('collection')])
    for (const [i, b] of [...el.children].entries()) b.setAttribute('aria-current', id === i)
  document.title = 'MOLT · ' + specimens[id][0]
}
function visit() {
  visited |= 1 << current
  storage.put('seen', visited)
}
function remember() {
  const shared = route() === current ? shareData() : []
  echo = shared.length ? shared : storage.get('echo:' + current, [])
  if (
    !Array.isArray(echo) ||
    !echo.every((a) => Array.isArray(a) && (a.length === 5 || a.length === 6) && a.every(Number.isFinite))
  )
    echo = []
  showEcho(shared.length > 0)
  if (playing) replayStart += 1.25
}
function showEcho(play) {
  playing = play && echo.length > 0
  $('share').hidden = !echo.length
  $('shareUrl').hidden = true
  $('echo').hidden = !echo.length || down
  $('echo').setAttribute('aria-pressed', playing)
  $('echo').lastElementChild.textContent = playing ? 'Stop echo' : 'Play echo'
  if (playing) {
    replayStart = elapsed
    loopIndex = -1
  }
  $('hint').lastElementChild.textContent = playing
    ? 'Drag to record again'
    : echo.length
      ? 'Hold to gather'
      : 'Drag to scatter'
}
function go(id, push = true) {
  wanted = (id + count()) % count()
  if (push && route() !== wanted) history.pushState(null, '', '#' + slug(wanted))
  advance()
}
async function advance() {
  if (!stage || loading || stage.from !== stage.to || current === wanted) return
  const id = wanted
  loading = true
  try {
    const a = await (flat ? stage.load(id) : load(id))
    if (id !== wanted) {
      loading = false
      return advance()
    }
    cancel()
    showEcho(false)
    zoom(1)
    s.erase = 1
    stage.set(stage.to, a)
    current = id
    remember()
    travelTime = 0
    caption(id)
    sound.change(id)
  } catch {
    if (id !== wanted) {
      loading = false
      return advance()
    }
    notice('Could not load. Try again.')
    wanted = current
    history.replaceState(null, '', '#' + slug(current))
  } finally {
    loading = false
  }
}
function navigate(dt) {
  if (stage.from === stage.to) return
  travelTime += dt
  const progress = limit(travelTime / (s.quiet ? 0.3 : 2.2))
  s.travel = progress * progress * (3 - 2 * progress)
  if (progress >= 1) {
    current = stage.to.id
    s.travel = 0
    stage.set(stage.to, stage.to)
    visit()
    advance()
  }
}
function zoom(value) {
  s.zoom = limit(value, 1, 3)
  root.classList.toggle('close', s.zoom > 1.04)
  $('back').hidden = s.zoom <= 1.04
  $('needle').style.bottom = (s.zoom - 1) * 50 + '%'
}
function strike(x, y, power = 1) {
  s.hx = x
  s.hy = y
  s.beat = power
  sound.strike(limit(x / 530, -1, 1), limit(y / 330, -1, 1), power)
  lastHit = elapsed
}
function pushPoint(first = false) {
  const { x, y } = stage.project(s.x, s.y)
  const angle = Math.atan2(y, x)
  if (!first) totalTurn += Math.atan2(Math.sin(angle - lastAngle), Math.cos(angle - lastAngle))
  lastAngle = angle
  if (Math.abs(totalTurn) > 5.8) {
    totalTurn = 0
    glowAt = elapsed
    sound.secret()
  }
  const speed = limit(Math.hypot(s.vx, s.vy) / 900)
  const hit = first || elapsed - lastHit > 0.14
  if (hit) strike(x, y, first ? 0.92 : 0.26 + speed * 0.49)
  // WebKit may deliver a complete short stroke between successive RAFs.
  const prev = echo.at(-1)
  if (first || !prev || elapsed - startedAt - prev[0] > 0.039 || Math.hypot(prev[1] - x, prev[2] - y) > 36) {
    const when = prev ? Math.max(elapsed - startedAt, prev[0] + 0.006) : 0
    echo.push([when, Math.round(x), Math.round(y), speed, hit ? 1 : 0, first ? 103 : s.radius])
    while (echo.length > 480 || when - echo[0][0] >= 6) echo.shift()
  }
}
function begin() {
  down = true
  startedAt = elapsed
  pressed = 0
  totalTurn = 0
  echo = []
  showEcho(false)
  const { x, y } = stage.project(s.x, s.y)
  centered = Math.hypot(x, y) < 69
  pushPoint(true)
}
function end() {
  if (!down) return
  down = false
  keyboard = false
  if (echo.length) {
    const first = echo[0][0]
    echo = echo.filter((a) => a[0] - first < 6)
    echo.forEach((a) => (a[0] -= first))
    unlink()
    storage.put('echo:' + current, echo)
  }
  showEcho(false)
}
function cancel() {
  end()
  touches.clear()
  s.away = true
  s.nx = 0
  s.ny = 0
  s.vx = 0
  s.vy = 0
  $('reticle').hidden = true
}
function move(x, y) {
  const duration = limit((performance.now() - lastMove) / 1000, 0.008, 0.08)
  s.vx = s.away ? 0 : (x - s.x) / duration
  s.vy = s.away ? 0 : (y - s.y) / duration
  lastMove = performance.now()
  s.x = x
  s.y = y
  s.away = false
  s.nx = limit((2 * x) / innerWidth - 1, -1, 1)
  s.ny = limit(1 - (2 * y) / innerHeight, -1, 1)
}
const touches = new Map()
function separation() {
  const [a, b] = [...touches.values()]
  return Math.hypot(a.x - b.x, a.y - b.y)
}
function controls() {
  let span, mag, previous, wasPlaying
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || !stage) return
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, e)
    if (touches.size > 1) {
      down = false
      echo = previous
      showEcho(wasPlaying)
      span = separation()
      mag = s.zoom
      return
    }
    previous = echo
    wasPlaying = playing
    move(e.clientX, e.clientY)
    begin()
  }
  canvas.onpointermove = (e) => {
    if (!stage || keyboard) return
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e)
    if (touches.size > 1) {
      const [a, b] = [...touches.values()]
      move((a.x + b.x) / 2, (a.y + b.y) / 2)
      zoom((mag * separation()) / Math.max(1, span))
      return
    }
    move(e.clientX, e.clientY)
    if (down) {
      const p = stage.project(s.x, s.y)
      if (Math.hypot(p.x, p.y) > 100) centered = false
      pushPoint()
    }
    const ring = $('reticle')
    ring.hidden = e.pointerType !== 'mouse' || s.quiet
    ring.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + (down ? 1.6 : 1) + ')'
  }
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    touches.delete(e.pointerId)
    end()
    if (e.pointerType !== 'mouse' && !touches.size) cancel()
  }
  canvas.onpointerleave = () => {
    if (!down && !touches.size) cancel()
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      move(e.clientX, e.clientY)
      zoom(s.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.009 : 0.00145) * (e.deltaMode === 1 ? 15 : 1)))
    },
    { passive: false },
  )
  $('back').onclick = () => zoom(1)
  $('prev').onclick = () => go(wanted - 1)
  $('next').onclick = () => go(wanted + 1)
  $('home').onclick = () => {
    cancel()
    zoom(1)
    go(0)
  }
  $('plus').onclick = () => zoom(s.zoom + 0.5)
  $('minus').onclick = () => zoom(s.zoom - 0.5)
  $('reset').onclick = () => {
    dialog.close()
    cancel()
    zoom(1)
    stage.clear()
    unlink()
    echo = []
    storage.put('echo:' + current, [])
    showEcho(false)
    s.beat = 0
    s.erase = 1
  }
  $('share').onclick = copyLink
  $('capture').onclick = () => {
    dialog.close()
    printing = true
  }
  $('echo').onclick = () => showEcho(!playing)
  window.onhashchange = () => {
    if (location.hash.startsWith('#solstice~') && !unlocked && shareData().length) {
      unlocked = true
      index()
    }
    const to = route()
    if (to === current) remember()
    go(to, false)
  }
  window.onkeydown = (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return
    const k = e.key.toLowerCase()
    if (k === ' ' && e.target.tagName === 'BUTTON') return
    if (e.repeat && !['+', '-', '='].includes(k)) return
    if (k === 'arrowright') go(wanted + 1)
    else if (k === 'arrowleft') go(wanted - 1)
    else if (/^[1-5]$/.test(k) && +k <= count()) go(+k - 1)
    else if (k === '+' || k === '=') zoom(s.zoom + 0.5)
    else if (k === '-') zoom(s.zoom - 0.5)
    else if (k === '0' || k === 'escape') {
      cancel()
      zoom(1)
      showEcho(false)
    } else if (k === 's') $('sound').click()
    else if (k === 'm') $('menu').click()
    else if (k === 'd') $('night').click()
    else if (k === 'p') $('capture').click()
    else if (k === 'e' && echo.length) showEcho(!playing)
    else if (k === ' ' && !down) {
      keyboard = true
      move(innerWidth / 2, innerHeight * 0.48)
      begin()
    } else return
    e.preventDefault()
  }
  window.onkeyup = (e) => {
    if (e.key === ' ' && keyboard) cancel()
  }
  window.onblur = cancel
  window.onresize = () => {
    stage.resize()
    cancel()
  }
}
function gesture(dt) {
  const speed = limit(Math.hypot(s.vx, s.vy) / 1100)
  if (down) {
    pressed += dt
    if (centered && pressed > 2.5 && !unlocked && (visited & 15) === 15) {
      unlocked = true
      storage.put('solstice', true)
      index()
      sound.secret()
      cancel()
      go(4)
    }
    if (elapsed - lastHit > 0.29) pushPoint()
  }
  s.force = down ? 1 : 0
  s.radius = 103 + speed * 57 + limit((pressed - 0.18) / 1.85) * (centered ? 730 : 224)
  s.replay = null
  if (playing) {
    const time = elapsed - replayStart
    $('echo').style.setProperty('--turn', limit(time / 6) + 'turn')
    if (time >= 6) {
      replayStart = elapsed
      loopIndex = -1
    } else
      while (loopIndex + 1 < echo.length && echo[loopIndex + 1][0] <= time) {
        const [, x, y, v, hit] = echo[++loopIndex]
        if (hit || loopIndex === 0) strike(x, y, 0.68 + v * 0.32)
      }
    const a = echo[loopIndex],
      b = echo[loopIndex + 1]
    if (a && time - a[0] < 0.31) {
      const f = b ? limit((time - a[0]) / Math.max(0.001, b[0] - a[0])) : 0
      s.replay = { x: a[1] + f * ((b || a)[1] - a[1]), y: a[2] + f * ((b || a)[2] - a[2]) }
      s.force = 1
      s.radius = a[5] ?? 115 + 75 * a[3]
    }
  }
  s.glow = Math.max(0, Math.sin(limit((elapsed - glowAt) / 2.45) * Math.PI)) * 0.77
  s.vx *= Math.exp(-dt * 13)
  s.vy *= Math.exp(-dt * 13)
  sound.motion(s.nx, s.ny, speed, s.force, s.zoom)
}
let printing = false,
  shield = false
function print() {
  printing = false
  const sheet = document.createElement('canvas')
  const c = sheet.getContext('2d'),
    w = (sheet.width = canvas.width),
    h = (sheet.height = canvas.height)
  const style = getComputedStyle(root)
  const g = c.createRadialGradient(w * 0.45, h * 0.44, 0, w * 0.45, h * 0.44, Math.max(w, h) * 0.74)
  g.addColorStop(0, style.getPropertyValue('--center'))
  g.addColorStop(1, style.getPropertyValue('--edge'))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.drawImage(canvas, 0, 0)
  const size = Math.min(w, h) * 0.036
  c.fillStyle = style.getPropertyValue('--type')
  c.font = 'italic ' + size + 'px Bodoni,serif'
  c.fillText($('name').textContent, w * 0.045, h * 0.94)
  c.font = '600 ' + size * 0.59 + 'px DM,sans-serif'
  c.textAlign = 'right'
  c.fillText('MOLT    /    ' + $('number').textContent, w * 0.955, h * 0.94)
  sheet.toBlob((blob) => {
    if (!blob) return notice('Could not save this print')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'Molt-' + slug(stage.to.id) + '.png'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 8000)
  })
}
let last = 0,
  raf = 0
function frame(now) {
  if (lost || document.hidden) return
  const dt = last ? limit((now - last) * 0.001, 0.001, 0.05) : 1 / 60
  last = now
  elapsed += dt
  if (!s.quiet) s.time += dt
  s.intro = (1 - limit(elapsed / 1.22)) ** 3
  navigate(dt)
  gesture(dt)
  const guard = down || s.beat > 0.15 || s.travel > 0 || elapsed < 0.9 || playing
  if (guard !== shield) {
    shield = guard
    root.classList.toggle('guard', shield)
  }
  stage.frame(s, dt)
  s.beat *= Math.exp(-dt * 6)
  s.erase = 0
  if (printing) print()
  raf = requestAnimationFrame(frame)
}
function resume() {
  cancelAnimationFrame(raf)
  last = 0
  raf = requestAnimationFrame(frame)
}
async function boot() {
  settings()
  index()
  caption(current)
  visit()
  remember()
  try {
    const first = await load(current)
    stage = new Stage(canvas, first)
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      lost = true
      cancel()
      notice('Restoring the collection')
    })
    canvas.addEventListener('webglcontextrestored', () => {
      lost = false
      stage.clear()
      stage.resize()
      resume()
    })
  } catch {
    flat = true
    const { Fallback } = await import('./fallback.js')
    const replacement = canvas.cloneNode()
    canvas.replaceWith(replacement)
    canvas = replacement
    stage = new Fallback(canvas, { id: current })
    await stage.ready
  }
  stage.quality = $('quality').value
  stage.resize()
  root.dataset.render = flat ? 'print' : 'webgl'
  sound.change(current)
  controls()
  advance()
  document.addEventListener('visibilitychange', () => {
    sound.visibility(!document.hidden)
    if (document.hidden) {
      cancel()
      cancelAnimationFrame(raf)
    } else resume()
  })
  frame(performance.now())
  performance.mark('molt-frame')
  $('loading').hidden = true
  performance.mark('molt-interactive')
  if (!flat) for (let i = 0; i < count(); i++) load(i).catch(() => {})
}
boot().catch((e) => {
  console.error(e)
  $('loading').innerHTML = '<button onclick="location.reload()">Collection unavailable. Retry ↻</button>'
  $('loading').style.pointerEvents = 'auto'
})
