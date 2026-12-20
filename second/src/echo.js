import './book.js'
import { Sound } from './audio.js'
const $ = (s) => document.querySelector(s)
const sleep = matchMedia('(prefers-reduced-motion:reduce)').matches
const sound = new Sound()
try {
  sound.setVolume(+(localStorage.getItem('fathom.level') || 80) / 100)
} catch {}
const stamp = () => performance.now() / 1000
const alphabet = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'
const cue = $('#cue')
let beats = [],
  started = 0,
  last = -10,
  mode = 'empty',
  head = 0,
  pan = 0,
  lean = 0,
  t = 0,
  prev = stamp()
const canvas = $('#trace')
const hash = location.hash.slice(1)
if (
  /^r[0-9a-zA-Z_-]{1,12}$/.test(hash) &&
  hash[1] === '0' &&
  ![...hash.slice(2)].some((c) => alphabet.indexOf(c) < 4)
) {
  let s = 0
  beats = [...hash.slice(1)].map((ch) => (s += alphabet.indexOf(ch) / 40))
  mode = 'ready'
  cue.textContent = 'Someone left you a signal. Press play.'
  $('#play').textContent = 'Play'
  $('.echoTitle h1').textContent = 'For you.'
}
function render() {
  const available = mode === 'ready'
  for (let n of ['play', 'share']) $('#' + n).disabled = !available
  $('#clear').disabled = !beats.length
  const end = beats.at(-1) || 0
  $('#tape').innerHTML = Array.from({ length: 101 }, (_, i) => {
    const d = Math.min(...beats.map((b) => Math.abs(i - (100 * (b + 0.2)) / (end + 0.4))))
    return '<i style="height:' + (3 + Math.max(0, 1 - d / 4) ** 1.65 * 27) + 'px"></i>'
  }).join('')
}
function reset() {
  mode = 'empty'
  last = -10
  beats = []
  head = 0
  $('#address').hidden = true
  cue.textContent = 'Tap a rhythm. Listen for an answer.'
  $('.echoTitle h1').textContent = 'Your signal.'
  history.replaceState(null, '', location.pathname)
  render()
}
function hit(reply, i) {
  last = stamp()
  if (!sound.enabled) return
  const note = [51, 53, 49, 56, 58, 56, 53, 51][i % 8]
  if (reply) sound.song(sound.now(), note, 0.48, 0.179, 0.26 * Math.sin(i))
  else sound.beacon(sound.now(), note + 24, false, 0.75, -0.2)
}
function knock() {
  const now = stamp()
  if (mode === 'record' && (beats.length >= 12 || now - last < 0.11)) return
  if (mode !== 'record') {
    reset()
    started = now
  }
  mode = 'record'
  const tick = beats.length ? beats.at(-1) + Math.min(63, Math.max(4, Math.round((now - last) * 40))) / 40 : 0
  hit(false, beats.length)
  beats.push(tick)
  cue.textContent =
    beats.length === 12 ? 'Signal full. Listening…' : 'Recording  ·  ' + beats.length + ' / 12'
  render()
}
function play(reply) {
  mode = reply ? 'answer' : 'play'
  head = 0
  started = stamp()
  cue.textContent = reply ? 'An answer from below.' : 'Sending…'
  $('#play').textContent = 'Replay'
  render()
}
function seal() {
  const key = beats.map((b, i) => alphabet[Math.round(40 * (b - (beats[i - 1] || 0)))]).join('')
  history.replaceState(null, '', '#r' + key)
}
function update() {
  const now = stamp()
  if (mode === 'record' && now - last > 1.36) play(true)
  if (mode === 'play' || mode === 'answer') {
    // Starting the answer resets the clock, even in this frame.
    const age = now - started
    if (head < beats.length && age >= beats[head]) hit(mode === 'answer', head++)
    if (age > beats.at(-1) + 1.16) {
      if (mode === 'play') play(true)
      else {
        mode = 'ready'
        seal()
        cue.textContent = 'She remembered every beat.'
        render()
      }
    }
  }
  const flashing = now - last < 0.23
  const n = mode === 'record' ? beats.length - 1 : head - 1
  const peak = ((beats[n] + 0.2) / (beats.at(-1) + 0.4)) * 100
  for (let i = 0; i < $('#tape').children.length; i++)
    $('#tape').children[i].classList.toggle('lit', flashing && Math.abs(i - peak) < 4)
}
$('#sound').onclick = async () => {
  if (sound.enabled) sound.mute()
  else {
    if (!sound.volume) sound.setVolume(0.8)
    await sound.enable()
  }
  $('#sound').setAttribute('aria-pressed', String(sound.enabled))
  $('#sound b').textContent = sound.enabled ? 'on' : 'off'
}
$('#play').onclick = () => play(false)
$('#clear').onclick = reset
$('#share').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href)
    cue.textContent = 'Signal link copied.'
  } catch {
    const i = $('#address')
    i.value = location.href
    i.hidden = false
    i.select()
    cue.textContent = 'Copy this link to keep your signal.'
  }
}
$('#tap').onclick = knock
canvas.addEventListener('click', knock)
window.onkeydown = (e) => {
  if (e.code === 'Space' && !e.repeat && !e.target.closest('button,a,input')) {
    e.preventDefault()
    knock()
  }
}
window.addEventListener('pointermove', (e) => {
  pan = (2 * e.clientX) / innerWidth - 1
})
document.addEventListener('visibilitychange', () => {
  sound.visibility(!document.hidden)
  if (document.hidden && ['record', 'play', 'answer'].includes(mode)) {
    mode = 'ready'
    seal()
    cue.textContent = 'Press replay to hear your signal.'
    render()
  }
})
render()
let draw = () => {}
async function init() {
  const [T, { makeWhale, swim }] = await Promise.all([import('three'), import('./whales.js')])
  if (!canvas.getContext('webgl2', { alpha: true })) throw new Error('WebGL unavailable')
  const gl = new T.WebGLRenderer({ canvas, alpha: true })
  const animal = makeWhale()
  const geo = animal.group.children[0].geometry
  geo.setIndex(null)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.1, 120)
  const u = { whaleTime: { value: 0 }, strike: { value: 0 }, pixel: { value: 1 }, reply: { value: 0 } }
  const pigment = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
  uniform float whaleTime, strike, pixel, reply;
  const float whaleSeed=0.;
  varying vec3 tint;
  ${swim}
  void main(){
  vec3 n=normal;vec3 p=flex(position,n);
  float k=fract(sin(float(gl_VertexID)*13.11)*1385.4);
  float front=exp(-abs(strike-abs(p.x*.061*(reply>.5?-1.:1.)+.66))*8.);
  p+=n*(.06+.44*front)*k;
  p.y+=.028*cos(k*145.+whaleTime);
  vec4 v=modelViewMatrix*vec4(p,1.);
  float rim=1.-abs(dot(normalize(normalMatrix*n),normalize(-v.xyz)));
  tint=mix(vec3(.35,.8,1.),mix(vec3(1.,.39,.1),vec3(.82,1.,.76),reply),front)*(.42+1.82*rim*rim+.88*front)*(.22+.78*k);
  gl_Position=projectionMatrix*v;
  gl_PointSize=pixel*(1.17+k*.62+.8*front);
  }`,
    fragmentShader: `varying vec3 tint;
  void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,(1.-smoothstep(.29,1.,r))*.84);}`,
  })
  const whale = new T.Points(geo, pigment)
  scene.add(whale)
  function fit() {
    const w = innerWidth,
      h = innerHeight
    u.pixel.value = Math.min(devicePixelRatio, 2) * Math.min(1, w / 860 + 0.32)
    gl.setPixelRatio(Math.min(2, devicePixelRatio))
    gl.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = Math.max(29, 40 / camera.aspect)
    camera.updateProjectionMatrix()
  }
  fit()
  addEventListener('resize', fit)
  draw = (age) => {
    whale.rotation.set(0.24, 0.15 + lean * 0.67 + 0.19 * Math.sin(0.5 * t), 0.11)
    whale.position.y = 0.27
    u.strike.value = age * 1.27
    u.reply.value = mode === 'answer' ? 1 : 0
    u.whaleTime.value = t
    gl.render(scene, camera)
  }
}
init().catch(() => {
  document.body.classList.add('no-gl')
})
function frame() {
  let now = stamp(),
    dt = Math.min(0.1, now - prev)
  prev = now
  if (!sleep) {
    t += dt
    lean += (pan - lean) * dt * 3
  }
  update()
  sound.tick(4, 0, lean)
  draw(now - last)
  requestAnimationFrame(frame)
}
frame()
