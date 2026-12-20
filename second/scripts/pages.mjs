import { mkdir, writeFile } from 'node:fs/promises'
import { chapters, pad, href } from '../src/story.js'
const icon = (paths, w = 24, h = w) =>
  `<svg width="${w}" height="${h}" aria-hidden="true" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
const bars = Array.from(
  { length: 13 },
  (_, i) => `<i style="--k:${i};--h:${[4, 8, 13, 4, 11, 18, 9, 5, 15, 8, 12, 7, 3][i]}px"></i>`,
).join('')
const beacon = icon(
  '<circle cx="22" cy="22" r="2.5" fill="currentColor"/><circle cx="22" cy="22" r="9" stroke-dasharray="27 2"/><circle cx="22" cy="22" r="15" opacity=".6"/><path d="m22 22 13-13"/>',
  44,
)
const down = icon('<path d="M12 3v17m-7-7 7 7 7-7"/>')
const brand = `<a href="/" data-page="0" class="brand" aria-label="Fathom home">${icon('<g stroke-width="2.8"><path d="M1.5 18H7L11 10l7 18L24 4l6 19 4-5h7"/></g>', 43, 32)}<span>FATHOM</span></a>`
const head = (title, desc) => `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#021821">
<link rel="icon" type="image/svg+xml" href="/mark.svg">
<link rel="stylesheet" href="/src/style.css">
</head>`
const chapterList = chapters
  .map(
    (d, i) =>
      `<a href="${href(i)}" data-page="${i}"><em>${pad(i + 1)}</em><b>${d.name}</b><span>${d.depth} m</span></a>`,
  )
  .join('')
for (const [i, d] of chapters.entries()) {
  const title = i === 0 ? 'Fathom · An interactive deep-sea story' : d.name + ' · Fathom'
  const html =
    head(title, d.text) +
    `
<body data-page="${i}">
 <div id="loader" aria-label="Preparing the dive"><b></b><b></b><b></b></div>
 <div id="stage" aria-hidden="true"><canvas id="ocean"></canvas><div id="still"></div><div id="ripple"></div></div>
 <div id="shade"></div>
 <header>
 ${brand}
 <div class="heads">
 <button id="sound" aria-label="Sound" aria-pressed="false"><span class="bars">${bars}</span><span>Sound <b>off</b></span></button>
 <a href="/logbook/" id="log">Logbook</a>
 <button id="menu" aria-haspopup="dialog">Chapters<span class="hamb"><i></i><i></i></span></button>
 </div>
 </header>
 <aside aria-label="Chapter navigation">
 <div class="gauge">${chapters.map((c, j) => `<a data-page="${j}" aria-label="${pad(j + 1)}. ${c.name}" href="${href(j)}"><span></span><b>${c.name}</b></a>`).join('')}<u></u></div>
 </aside>
 <main id="copy" tabindex="-1">
 <span class="kicker mono"><em>${pad(i + 1)}</em><span>${d.station}</span></span>
 <h1>${d.title.replace('\n', '<br>')}</h1>
 <p>${d.text}</p>
 <span class="accessible" id="alt">${d.before ?? d.caption}</span>
 <div id="decisions"></div>
 </main>
 <div id="narration" class="accessible" aria-live="polite" aria-atomic="true"></div>
 <div id="subtitle" role="status" aria-live="polite"></div>
 <footer>
 <div id="readout"><span class="dial"></span><span><strong>${String(d.depth).padStart(3, '0')}</strong> <em>m</em></span><i></i><span class="label">Depth</span></div>
 <a href="${href(i === 5 ? 0 : i + 1)}" id="next"><span>${down}</span><b>${i === 0 ? 'Scroll to dive' : i === 5 ? 'Dive again' : 'Continue'}</b></a>
 <button id="signal"><span class="tx"><b>Send signal</b><i></i><i></i><i></i></span><span class="ring">${beacon}</span></button>
 </footer>
 <dialog id="index" aria-labelledby="heading">
 <div class="panel">
 <div class="paneltop"><span id="heading" class="mono">Chapters &nbsp; / &nbsp; 06</span><button id="close" aria-label="Close chapters">Close ${icon('<path d="M5 5l14 14M19 5 5 19"/>')}</button></div>
 <div class="columns">
 <nav>${chapterList}</nav>
 <section><a class="book" href="/logbook/">Dive logbook ↗</a>
 <p>Scroll or swipe to travel. Drag sideways to look around. Tap the water or press Space to send a signal. Hold still on the water or hold H to find a memory.</p>
 <label>Sound level<input type="range" min="0" max="100" id="level" value="80"></label>
 <label>Motion<select id="motion"><option value="auto">System</option><option value="full">Full</option><option value="reduce">Reduced</option></select></label>
 <label>Detail<select id="detail"><option value="auto">Auto</option><option value="high">High</option><option value="low">Light</option></select></label>
 </section></div></div>
 </dialog>
 <noscript><a href="/logbook/">Read the complete dive log</a></noscript>
 <script type="module" src="/src/main.js"></script>
</body></html>`
  if (d.path) await mkdir(d.path, { recursive: true })
  await writeFile('.' + href(i) + 'index.html', html)
}
await mkdir('logbook', { recursive: true })
await writeFile(
  'logbook/index.html',
  head(
    'The dive log · Fathom',
    'Six entries from the logbook of Noa Vale, pilot of the observation submersible 07.',
  ) +
    `
<body class="logbook">
<header>${brand}<a id="resume" href="/">Return to dive ↗</a></header>
<main><div class="jacket"><div class="mono">Expedition 07 &nbsp; / &nbsp; Personal records</div>
<h1>Dive log.</h1><div class="byline"><span>Noa Vale, pilot</span><span>Faroe Shelf</span></div></div>
${chapters.map((d, i) => `<article id="entry-${i + 1}"><div class="fig"><a href="${href(i)}" aria-label="Visit chapter ${i + 1}, ${d.name}"><img src="/stills/${i}.webp" width="1280" height="800" alt="${d.caption}" loading="lazy"></a><div class="meta"><span>FIG. ${pad(i + 1)} &nbsp; / &nbsp; ${d.station}</span><span>${d.depth} m</span></div></div><section><div class="mono">${d.time} UTC &nbsp; · &nbsp; ${d.label}</div><h2>${d.name}</h2>${d.note.map((x) => '<p>' + x + '</p>').join('')}<a href="${href(i)}">Enter chapter ${pad(i + 1)} ↗</a></section></article>`).join('')}
<div class="colophon"><p>Fathom is a work of fiction. The names, expedition, creatures’ behaviour and underwater geography are imagined. All vessels, wildlife, sound and music were made for this story.</p><a href="/echo/">Leave a signal ↗</a><a href="/">Dive again ↑</a></div></main>
<script type="module" src="/src/book.js"></script></body></html>`,
)
await mkdir('echo', { recursive: true })
await writeFile(
  'echo/index.html',
  head('A signal for you · Fathom', 'Send your own knock into the water and listen to what comes back.') +
    `
<body class="echo">
<header>${brand}<div class="heads"><button id="sound" aria-label="Sound" aria-pressed="false"><span class="bars">${bars}</span><span>Sound <b>off</b></span></button><a id="resume" href="/surface/">Return ↗</a></div></header>
<main>
<div class="echoTitle"><div class="mono">After the dive &nbsp; / &nbsp; Hydrophone 07</div><h1>Your signal.</h1></div>
<canvas id="trace" aria-hidden="true"></canvas>
<div id="player">
 <p role="status" id="cue">Tap a rhythm. Listen for an answer.</p>
 <div id="tape" aria-hidden="true"></div>
 <div id="controls"><button id="tap" class="decide primary">Knock <span>·</span></button><button class="decide" id="play" disabled>Replay</button><button class="decide" id="share" disabled>Copy link</button><button class="decide" id="clear" disabled>Clear</button></div>
 <input id="address" readonly hidden aria-label="Signal link">
</div>
</main>
<script type="module" src="/src/echo.js"></script>
</body></html>`,
)
