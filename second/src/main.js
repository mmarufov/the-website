import { chapters, href, endings, reply, pad } from './story.js'
import { Sound } from './audio.js'

const $ = (s) => document.querySelector(s)
const el = document.documentElement
const body = document.body
const canvas = $('#ocean'),
  copy = $('#copy'),
  decisions = $('#decisions'),
  menu = $('#index'),
  next = $('#next'),
  signal = $('#signal')
const system = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))
const smooth = (t) => t * t * (3 - 2 * t)
const width = () => window.innerWidth
const height = () => window.innerHeight
const store = {
  read(name, fallback) {
    try {
      return localStorage.getItem('fathom.' + name) ?? fallback
    } catch {
      return fallback
    }
  },
  write(name, value) {
    try {
      localStorage.setItem('fathom.' + name, value)
    } catch {}
  },
}
const sound = new Sound()
let stage,
  ratio = 1,
  resizing = 0,
  quiet = false,
  hidden = false,
  dead = false
let p = Number(body.dataset.page),
  page = p,
  dest = p,
  jump = null,
  time = 0,
  playhead = 0,
  prev = 0
let callStart = -100,
  foundAt = -100,
  finishAt = -100,
  answered = false,
  ending = '',
  revealed = false
let sendingFrom = -1,
  listen = 0,
  holdKey = false,
  held = false,
  recent = false
let mx = 0,
  my = 0,
  x = 0,
  y = 0,
  pan = 0,
  orbit = 0,
  grab,
  lock = 0,
  fromHistory = false
let samples = [],
  dropTime = -10,
  seq = 0,
  lastStatus = '',
  lastPage = -1,
  repeatCall = -10
const route = () =>
  Math.max(
    0,
    chapters.findIndex((_, i) => href(i) === location.pathname.replace(/index\.html$/, '')),
  )
const options = ['motion', 'detail', 'level']
for (const opt of options) {
  const input = $('#' + opt)
  input.value = store.read(opt, input.value)
  input.oninput = () => {
    store.write(opt, input.value)
    preferences()
  }
}
function preferences() {
  quiet = $('#motion').value === 'reduce' || ($('#motion').value === 'auto' && system.matches)
  el.classList.toggle('quiet', quiet)
  sound.setVolume(Number($('#level').value) / 100)
  if (quiet) {
    orbit = x = y = 0
    if (jump) settle()
  }
  size()
}
system.addEventListener('change', preferences)
function size(auto = false) {
  if (stage) {
    const w = width(),
      h = height(),
      mode = $('#detail').value
    if (!auto)
      ratio = Math.min(
        Math.max(1, devicePixelRatio),
        mode === 'low' ? 1 : mode === 'high' ? 2.3 : 1.75,
        Math.sqrt((mode === 'low' ? 1040000 : mode === 'high' ? 5500000 : 2850000) / (w * h)),
      )
    stage.size(w, h, ratio)
    lastPage = -1
  }
  updateCopy()
}
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizing)
  resizing = requestAnimationFrame(() => size())
})
function oneButton(label, action, primary = false) {
  const b = document.createElement('button')
  b.className = 'decide' + (primary ? ' primary' : '')
  b.textContent = label
  b.addEventListener('click', action)
  decisions.append(b)
}
function updateCopy(animate = false) {
  const d = chapters[page]
  body.dataset.page = page
  document.title = page === 0 ? 'Fathom · An interactive deep-sea story' : d.name + ' · Fathom'
  $('#alt').textContent = page === 4 && !revealed ? d.before : d.caption
  const card = page === 5 && ending ? endings[ending] : page === 4 && revealed ? reply : d
  $('.kicker em').textContent = pad(page + 1)
  $('.kicker span').textContent = d.station
  $('#copy h1').innerHTML = card.title.replace('\n', width() / height() < 0.84 ? ' ' : '<br>')
  $('#copy h1').classList.toggle('show', el.dataset.render === 'still')
  $('#copy p').textContent = card.text
  decisions.replaceChildren()
  if (page === 4 && !revealed) oneButton('Knock back', transmit, true)
  if (page === 5) {
    if (!ending) {
      oneButton('Add a beat', () => choose('add'), true)
      oneButton('Just listen', () => choose('listen'))
    } else {
      const a = document.createElement('a')
      const b = document.createElement('a')
      b.className = 'decide primary'
      b.href = '/echo/'
      b.textContent = 'Leave your own signal ↗'
      decisions.append(b)
      a.className = 'decide'
      a.href = '/logbook/'
      a.textContent = 'Read the logbook'
      decisions.append(a)
      oneButton('Choose again', () => {
        ending = ''
        finishAt = -100
        updateCopy(true)
      })
    }
  }
  const msg =
    page === 0
      ? matchMedia('(pointer: coarse)').matches
        ? 'Swipe to dive'
        : 'Scroll to dive'
      : page === 5
        ? 'Dive again'
        : page === 4
          ? 'Ascend'
          : 'Continue'
  $('#next b').textContent = msg
  next.href = href((page + 1) % 6)
  $('#log').href = '/logbook/#entry-' + (page + 1)
  $('.book').href = $('#log').href
  for (const link of document.querySelectorAll('a[data-page]')) {
    if (Number(link.dataset.page) === page) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  }
  if (el.dataset.render === 'still') stillImage()
  if (animate) {
    savePlace()
    announce()
  }
  if (animate && !quiet)
    copy.animate(
      [
        { opacity: 0.14, filter: 'blur(7px)' },
        { opacity: 1, filter: 'blur(0px)' },
      ],
      { duration: 700, easing: 'ease-out' },
    )
}
function textStatus(text) {
  if (text === lastStatus) return
  lastStatus = text
  $('#subtitle').textContent = text
}
// The visit belongs to the browser history entry. A new tab starts a new story.
function place() {
  return { page, ending, revealed }
}
function savePlace() {
  if (route() === page) history.replaceState(place(), '', location.href)
}
function restorePlace(state) {
  if (state?.page !== route()) return
  ending = Object.hasOwn(endings, state.ending) ? state.ending : ''
  revealed = state.revealed === true
  foundAt = finishAt = callStart = -100
  answered = true
}
function announce() {
  const d = chapters[page]
  const card = page === 5 && ending ? endings[ending] : page === 4 && revealed ? reply : d
  $('#narration').textContent = [
    d.name,
    card.title.replace('\n', ' '),
    card.text,
    $('#alt').textContent,
  ].join(' ')
}
function atPage(i, write = true) {
  if (i === page) return
  page = i
  updateCopy()
  if (write && !fromHistory && route() !== page) history.pushState(place(), '', href(page))
  if (document.activeElement?.closest('#decisions')) copy.focus()
}
function settle() {
  p = dest
  jump = null
  atPage(dest)
  fromHistory = false
  if (route() !== page) history.replaceState(place(), '', href(page))
  if (body.dataset.settled !== undefined || stage || el.dataset.render) announce()
  body.dataset.settled = page
  if (stage && !dead) stage.warm(dest)
}
function travel(to, { historyEvent = false, restart = false, duration } = {}) {
  if (to < 0 || to > 5) return
  if (menu.open) menu.close()

  grab = null
  orbit = 0
  holdKey = false
  held = false
  if (restart) {
    revealed = false
    ending = ''
    finishAt = foundAt = callStart = -100
    answered = false
    repeatCall = -10
    sendingFrom = -1
  }
  if (!historyEvent && dest === to && jump) return
  dest = to
  fromHistory = historyEvent
  const span = Math.abs(to - p)
  jump = { start: p, t: playhead, duration: duration ?? Math.min(3.3, 1.75 + 0.62 * span), far: span > 1.6 }
  if (quiet || el.dataset.render === 'still' || span < 0.002) {
    settle()
    updateCopy()
    return
  }
  delete body.dataset.settled
  if (!historyEvent) sound.chime()
}
function move(by) {
  if (page === 4 && by > 0 && !revealed) {
    transmit()
    return
  }
  travel(clamp((jump ? dest : page) + by, 0, 5))
}
function showAnswer() {
  if (revealed) return
  revealed = true
  foundAt = playhead
  if (page === 4) updateCopy(true)
}
function transmit() {
  if (menu.open) return
  if (page === 4 && !revealed && playhead - repeatCall < 2.15) {
    sendingFrom = 4
    showAnswer()
    return
  }
  if (playhead - repeatCall < 2.15 || playhead - finishAt < 6) return
  if (page === 4 && !revealed && sendingFrom === 4 && playhead - callStart < 3) {
    showAnswer()
    return
  }
  repeatCall = callStart = playhead
  answered = false
  sendingFrom = page
  sound.call()
  if (page === 4) showAnswer()
  if (el.dataset.render === 'still') {
    const ring = $('#ripple')
    ring.classList.remove('on')
    void ring.offsetWidth
    ring.classList.add('on')
  }
}
function choose(type) {
  if (ending || page !== 5) return
  ending = type
  finishAt = playhead
  answered = true
  callStart = type === 'add' ? playhead : -100
  sound.coda(type)
  updateCopy(true)
}
function soundState() {
  $('#sound').setAttribute('aria-pressed', String(sound.enabled))
  $('#sound b').textContent = sound.enabled ? 'on' : 'off'
}
async function audio() {
  if (sound.enabled) sound.mute()
  else {
    if (!sound.volume) {
      $('#level').value = 65
      store.write('level', '65')
      sound.setVolume(0.65)
    }
    if (await sound.enable()) sound.ping(0.4)
    else {
      sound.mute()
      $('#sound b').textContent = 'unavailable'
      return
    }
  }
  soundState()
}
$('#sound').onclick = audio
signal.onclick = transmit
signal.title = 'Tap to send. Hold the water for a memory.'
next.onclick = (e) => {
  e.preventDefault()
  if (page === 5) travel(0, { restart: true })
  else move(1)
}
$('#menu').onclick = () => {
  sound.chime()
  menu.showModal()
  $('.panel').scrollTop = 0
}
$('#close').onclick = () => menu.close()
menu.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return
  const order = Array.from(menu.querySelectorAll('button,a[href],input,select'))
  const i = order.indexOf(document.activeElement)
  e.preventDefault()
  order[(i + (e.shiftKey ? -1 : 1) + order.length) % order.length].focus()
})
menu.addEventListener('close', () => {
  sound.chime()
  prev = 0
})
for (let link of document.querySelectorAll('a[data-page]')) {
  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
    e.preventDefault()
    travel(Number(link.dataset.page), { restart: link.classList.contains('brand') })
  })
}
history.scrollRestoration = 'manual'
window.addEventListener('popstate', (e) => {
  restorePlace(e.state)
  travel(route(), { historyEvent: true })
})
window.addEventListener('keydown', (e) => {
  if (menu.open || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return
  if (e.code === 'KeyH' && !jump) {
    holdKey = true
    return
  }
  if (e.code === 'Space' && e.target.closest('button,a')) return
  const events = {
    ArrowDown: () => move(1),
    ArrowRight: () => move(1),
    PageDown: () => move(1),
    ArrowUp: () => move(-1),
    ArrowLeft: () => move(-1),
    PageUp: () => move(-1),
    Home: () => travel(0, { restart: true }),
    End: () => travel(5),
    Space: transmit,
    KeyS: audio,
    KeyM: () => $('#menu').click(),
    KeyL: () => $('#log').click(),
    Escape: () => {
      orbit = 0
      if (jump) travel(page)
    },
  }
  if (events[e.code]) {
    e.preventDefault()
    events[e.code]()
  }
  if (/^Digit[1-6]$/.test(e.code)) travel(+e.key - 1)
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyH') holdKey = false
})
const memories = [
  '“Whichever side of the door you’re on, wait for the answer.”',
  'I thought she was asking permission to go. She was saying goodbye.',
  'In the spaces between knocks, I can hear something breathe.',
  'On the back of her chart, in my handwriting, “Mum taught her to knock.”',
  'She always held the last note a little too long.',
  'I wrote down both our mothers.',
]
const memory = document.createElement('div')
memory.id = 'memory'
memory.setAttribute('role', 'status')
document.body.append(memory)
function takeMemory(dt) {
  if (grab && grab.moved < 10 && !jump && !menu.open && playhead - grab.since > 0.47) grab.long = true
  const active = Boolean((grab?.long || holdKey) && !menu.open && !jump)
  if (active !== held) {
    held = active
    if (active) {
      memory.textContent = memories[page]
      sound.ping(0.78)
    }
  }
  const before = listen
  listen = quiet ? +active : clamp(listen + dt * (active ? 1.1 : -1.78))
  if (listen !== before || held) {
    const w = smooth(listen)
    memory.style.opacity = w
    body.classList.toggle('looking', active)
  }
}
function scrollBy(delta) {
  const now = performance.now()
  if (!delta || now < lock) return
  if (page === 4 && delta > 0 && !revealed) {
    transmit()
    lock = now + 1600
    return
  }
  if (page === 4 && delta > 0 && playhead - foundAt < 1.55) return
  if (jump) {
    if (Math.sign(dest - p) === Math.sign(delta)) return
    if (Math.abs(delta) < 14) return
    travel(clamp(dest + Math.sign(delta), 0, 5), { duration: 1.25 })
    return
  }
  if ((delta > 0 && page === 5) || (delta < 0 && page === 0)) return
  lock = now + 480
  travel(page + Math.sign(delta))
}
let wheelSum = 0,
  wheelTime = -1000
window.addEventListener(
  'wheel',
  (e) => {
    if (menu.open || e.ctrlKey) return
    e.preventDefault()
    if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
    let d = e.deltaY * (e.deltaMode ? 40 : 1)
    const ms = performance.now()
    if (ms - wheelTime > 220 || Math.sign(wheelSum) !== Math.sign(d)) wheelSum = 0
    wheelTime = ms
    wheelSum += d
    if (Math.abs(wheelSum) > 38) {
      scrollBy(wheelSum)
      wheelSum = 0
    }
  },
  { passive: false },
)
const deck = $('#stage')
deck.onpointerdown = (e) => {
  if (grab || e.button) return
  deck.setPointerCapture(e.pointerId)
  grab = { id: e.pointerId, since: playhead, x: e.clientX, y: e.clientY, orbit, moved: 0 }
}
window.addEventListener('pointermove', (e) => {
  if (menu.open || quiet) return
  if (e.pointerType !== 'touch' || grab) {
    x = (e.clientX / width()) * 2 - 1
    y = 1 - (e.clientY / height()) * 2
  }
})
deck.onpointermove = (e) => {
  if (!grab || grab.id !== e.pointerId) return
  const dx = e.clientX - grab.x,
    dy = e.clientY - grab.y
  grab.moved = Math.max(grab.moved, Math.hypot(dx, dy))
  if (Math.abs(dx) > Math.abs(dy) && !quiet) orbit = clamp(grab.orbit - (dx / width()) * 1.8, -0.77, 0.77)
}
deck.onpointerup = (e) => {
  if (!grab || grab.id !== e.pointerId) return
  const dx = e.clientX - grab.x,
    dy = e.clientY - grab.y
  if (grab.long) {
    grab = null
    return
  }
  if (Math.abs(dy) > 26 && Math.abs(dy) > Math.abs(dx)) scrollBy(-dy * 2)
  else if (Math.max(Math.abs(dx), Math.abs(dy), grab.moved) < 12) transmit()
  if (e.pointerType === 'touch') x = y = 0
  grab = null
}
deck.onpointercancel = () => {
  grab = null
  x = y = 0
}
window.addEventListener('blur', () => {
  x = y = 0
  grab = null
  holdKey = false
})
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden
  prev = 0
  sound.visibility(!hidden)
})
function stillImage() {
  $('#still').style.backgroundImage =
    'url("/stills/' +
    page +
    (page === 4 && !revealed ? '-dark' : '') +
    (width() / height() < 0.84 ? '-p' : '') +
    '.webp")'
}
function fallback() {
  el.dataset.render = 'still'
  updateCopy()
  stillImage()
  settle()
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  dead = true
  fallback()
})
canvas.addEventListener('webglcontextrestored', () => {
  requestAnimationFrame(() => {
    dead = false
    stage.restore()
    el.dataset.render = 'webgl'
    size()
    updateCopy()
    prev = 0
  })
})
function adapt(dt) {
  if ($('#detail').value !== 'auto' || !stage || quiet || dead || dropTime + 2 > playhead || dt > 0.2) return
  samples.push(dt * 1000)
  if (samples.length < 60) return
  samples.sort((a, b) => a - b)
  const mid = samples[29],
    high = samples[55]
  // Respect browsers which deliver steady 30Hz callbacks even at low load.
  if (mid > 36 || high > 43 || (mid > 19 && mid < 31)) {
    if (ratio > 0.81) {
      ratio = Math.max(0.8, ratio * 0.82)
      size(true)
      dropTime = playhead
    }
  }
  samples = []
}
function draw(ms) {
  if (hidden) return
  const dt = prev ? Math.min(0.09, (ms - prev) / 1000) : 0.016
  prev = ms
  playhead += dt
  const before = p
  if (jump) {
    let q = jump.duration ? clamp((playhead - jump.t) / jump.duration) : 1
    // Symmetric eased motion. A long jump goes through darkness, keeping
    // intermediate chapter names out of the way of a direct selection.
    const k = smooth(q)
    p = jump.far ? (q < 0.5 ? jump.start : dest) : jump.start + (dest - jump.start) * k
    if (q >= 0.5) atPage(dest)
    if (q >= 1) settle()
  }
  const speed = clamp((p - before) / Math.max(dt, 0.001), -2, 2)
  const alpha = jump?.far ? 1 - smooth(clamp(1 - Math.abs(((playhead - jump.t) / jump.duration) * 2 - 1))) : 1
  deck.style.opacity = String(alpha)
  takeMemory(dt)
  const visible = (1 - smooth(listen)) * alpha * (1 - smooth(clamp((Math.abs(p - page) - 0.012) / 0.235)))
  copy.style.opacity = visible
  copy.style.visibility = visible < 0.02 ? 'hidden' : 'visible'
  copy.style.translate = quiet ? '' : '0 ' + (p - page) * -16 + 'vh'
  $('#shade').style.setProperty('--shade', page === 0 ? 0 : visible * 0.96)
  const f = Math.min(4, Math.floor(p))
  $('#readout strong').textContent = String(
    Math.round(chapters[f].depth + (chapters[f + 1].depth - chapters[f].depth) * (p - f)),
  ).padStart(3, '0')
  $('.dial').style.setProperty('--turn', p * 108 + 'deg')
  $('.gauge').style.setProperty('--pos', ((p + 0.5) / 6) * 100 + '%')
  if (!quiet && !menu.open) {
    time += dt
    mx += (x - mx) * (1 - Math.exp(-5.3 * dt))
    my += (y - my) * (1 - Math.exp(-5.3 * dt))
    if (!grab) orbit *= Math.exp(-1.65 * dt)
    pan += (orbit - pan) * (1 - Math.exp(-10 * dt))
  } else if (quiet) mx = my = pan = 0
  const age = playhead - callStart,
    endAge = playhead - finishAt
  if (!answered && age >= 2.42 && age < 6 && sendingFrom >= 4) {
    answered = true
    sound.answer()
  }
  const found = revealed ? (quiet ? 1 : smooth(clamp((playhead - foundAt) / 2.86))) : 0
  const final = ending ? (quiet ? 1 : smooth(clamp((endAge - 0.22) / 5))) : 0
  let tx =
    age < 2.13
      ? 'Transmitting'
      : age < (sendingFrom >= 4 ? 2.42 : 3)
        ? 'Listening'
        : age < 5.6 && sendingFrom >= 4
          ? 'Reply received'
          : 'Send signal'
  if (endAge < 6.4 && ending)
    tx =
      ending === 'add' && endAge < 2.8
        ? 'Transmitting'
        : endAge < (ending === 'add' ? 3.05 : 1.12)
          ? 'Listening'
          : 'Reply received'
  signal.classList.toggle('sending', tx !== 'Send signal')
  if ($('.tx b').textContent !== tx) $('.tx b').textContent = tx
  signal.setAttribute('aria-label', tx)
  const rx = tx === 'Reply received'
  const beat = rx && endAge < 6.4 ? endAge - (ending === 'add' ? 3.05 : 1.12) : rx ? age - 2.42 : age
  const spacing = rx && endAge >= 6.4 ? 0.61 : 0.46
  document
    .querySelectorAll('.tx i')
    .forEach((led, i) =>
      led.classList.toggle('lit', beat >= i * spacing && beat < i * spacing + (i === 2 ? 1.21 : 0.29)),
    )
  const portable = width() / height() < 0.84
  $('#subtitle').classList.toggle('accessible', !portable && !rx)
  textStatus(
    endAge < 6.42 && ending
      ? rx
        ? ending === 'add'
          ? 'Reply  ·  ·  ━  ·  ·'
          : 'Reply  ·  ·  ━'
        : tx
      : portable && tx !== 'Send signal'
        ? tx
        : '',
  )
  sound.tick(p, speed, mx)
  if (stage && !dead) {
    const moving =
      !quiet || jump || listen > 0 || recent || age < 6 || endAge < 6.5 || seq % 10 === 0 || p !== lastPage
    if (moving)
      stage.frame({
        p,
        t: time,
        speed,
        mx,
        my,
        pan,
        age: age > 6 ? -1 : age,
        found,
        final,
        quiet,
        listen: smooth(listen),
      })
    adapt(dt)
  }
  lastPage = p
  recent = listen > 0
  seq++
}
function loop(ms) {
  try {
    draw(ms)
  } catch (e) {
    if (dead) throw e
    dead = true
    fallback()
    console.error(e)
  }
  requestAnimationFrame(loop)
}
preferences()
restorePlace(history.state)
updateCopy()
savePlace()
settle()
performance.mark('controls-ready')
async function init() {
  try {
    const { buildScene } = await import('./scene.js')
    if (!canvas.getContext('webgl2', { alpha: false, powerPreference: 'high-performance', stencil: false }))
      throw new Error('No WebGL2')
    stage = buildScene(canvas)
    size()
    await document.fonts.ready
    draw(performance.now())
    el.dataset.render = 'webgl'
  } catch (e) {
    console.warn('Switching to the photographic edition.', e)
    dead = true
    fallback()
  }

  performance.mark('scene-ready')
  stage?.warm(page)
  requestAnimationFrame(loop)
}
init()
