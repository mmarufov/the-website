# MOLT & Fathom

Brush a moth’s wing to play a few notes. Dive beneath the Faroe Shelf to answer a knock. Both websites let you send someone a sound you made with a gesture.

![Emberwing scattering into tiny orange moths where a stroke crosses its right wing](docs/images/emberwing.jpg)

[Run locally](#run-locally) · [MOLT](#molt) · [Fathom](#fathom) · [Tests](#tests)

## Run locally

Use Node.js 22.12+ and npm. Each site has its own lockfile, build and preview server. The artwork ships with the source. You can run either site on its own.

```sh
git clone https://github.com/mmarufov/molt-and-fathom.git
cd molt-and-fathom
```

**MOLT** runs from the repository root at [127.0.0.1:4173](http://127.0.0.1:4173/).

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

**Fathom** runs from [second/](second/) at [127.0.0.1:4174](http://127.0.0.1:4174/). Start from the repository root in a second terminal if MOLT is still running.

```sh
cd second
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

For live editing, run `npm run dev` in the site’s folder. Open the HTTP address the server prints. Both sites start muted. Press **S** to listen.

## MOLT

A field guide to imaginary moths. Choose **2** for Blue Hour, press **D** to switch off the lights, then hold the center of the moth. Watch what happens to the blue markings as the scales lift away.

| Blue Hour in the darkroom | Holding the center |
| --- | --- |
| ![Turquoise stripes and eyespots on Blue Hour against dark paper](docs/images/blue-hour.jpg) | ![The same blue scales suspended in two loose spirals above the wings](docs/images/flight.jpg) |

- **Drag** across the wings to play them. Press **E** to loop the last six seconds of your stroke or **P** to save a PNG mid-flight.
- **←** and **→** change specimens. Pinch or use **+** and **−** to inspect the scales. **0** pulls back.
- **M** opens the field guide. Try *Paint with light*, then copy an echo link to share the gesture.

[The plate generator](scripts/plates.js) draws one side of each specimen. [The renderer](src/stage.js) mirrors the pigments but gives each scale its own motion. Blue Hour has 112,184 scales. A [shader](src/flight.js) updates their positions and velocities in textures so a stroke can disturb one wing while the other stays still.

[Sound design](docs/audio.md) · [Inside MOLT, with spoilers](docs/inside.md) · [Performance notes](docs/verification.md) · [Credits and licenses](docs/credits.md)

## Fathom

Two short knocks, one long. Twelve years after her mother died, a pilot hears their old signal coming from the seabed. Follow it down through six chapters, read the pilot’s log, then tap out your own reply.

![An orange submersible shines its lights through the title Fathom as fish pass overhead](second/docs/images/dive.jpg)

- **Scroll**, swipe vertically or use the arrow keys to travel. Drag sideways to look around.
- **Tap** the water or press **Space** to send a signal. Hold **H** to uncover a memory. Try both in the same place.
- **L** opens the matching log entry. **M** opens the chapter index. The epilogue lets you send up to twelve beats in a link.

| Send a signal | Hold a memory |
| --- | --- |
| ![A pulse lights up a jellyfish beside the submersible in the third chapter](second/docs/images/pulse.jpg) | ![The wreck of Nereid appears in blue contours behind a line from the pilot’s memory](second/docs/images/memory.jpg) |

Each chapter has [its own HTML document](second/scripts/pages.mjs). Between neighboring chapters, [one camera](second/src/scene.js) travels along a curve through the sets. [The water shader](second/src/water.js) uses scene depth to calculate where the pulse meets each surface, so the light reaches nearby objects first.

[Fathom guide and source map](second/README.md) · [Sound design](second/docs/audio.md) · [Performance notes](second/docs/verification.md) · [Credits and licenses](second/docs/credits.md)

## Playback and sharing

Both sites synthesize sound with Web Audio. MOLT’s links contain a specimen and a compact stroke. Fathom’s contain the timing between taps. Neither needs a microphone. A link to `127.0.0.1` only works for someone running the same site on that port. To share across devices, use an address both can reach.

The full scenes use WebGL2. MOLT can switch to a simpler Canvas 2D animation. Fathom keeps the story, choices and sound with illustrated stills. The screenshots above come from the WebGL versions running in Chrome.

## Tests

Install Google Chrome. After building both sites as above, run these commands from the repository root. Run the suites **one at a time** because both start a test server on port 4188.

```sh
npx playwright install webkit
npm test
(cd second && npm test)
```

<details>
<summary>MOLT source map, asset generation and static hosting</summary>

### Reproduce and verify

Use installed Google Chrome and install Playwright WebKit with `npx playwright install webkit`. For the default asset generator also install the Playwright Chromium build, or use `CHROME=1` as below. The full generation pipeline needs a WebGL2 environment. The film also requires FFmpeg with libx264, AAC and ffprobe. All scripts run from the repository root.

| Command | Purpose |
|---|---|
| `CHROME=1 npm run generate` | Rebuild the five binary wing tables, five transparent fallback prints and paper grain. Rebuild the site afterwards. |
| `npm run build && npm test` | Run the production build on an isolated preview at port 4188 in Chrome and Playwright WebKit. |
| `BENCH_DPR=2 BENCH_SECONDS=90 npm run bench` | Measure the separate production preview at 4173. Run alone. Output goes to `.context/tmp/perf.json`. |
| `npm run stills` | Capture desktop and simulated phone frames of the preview in `.context/stills`. |
| `FPS=60 npm run film` | Record a scripted 29.6-second performance of the preview to `.context/tmp/demo.mp4`. The default is 30 fps. |
| `npm run film -- --smoke` | Exercise only the first 20 frames and verify both media streams. |

### Source guide

| Files | Responsible for |
|---|---|
| [HTML](index.html), [CSS](src/style.css), [symbol](public/molt.svg) | The stage, keyboard focus, responsive controls and graphic identity |
| [Main module](src/main.js) | Input, gestures, persistence, history, capture, navigation and orchestration |
| [Wing artwork](scripts/plates.js), [table generator](scripts/generate.mjs), [print renderer](scripts/prints.mjs) | Reproducible assets |
| [Stage](src/stage.js), [flight shaders](src/flight.js), [anatomy](src/body.js) | Camera, per-scale state, pigments, geometry and lighting |
| [Print renderer for lower capabilities](src/fallback.js) | Canvas2D playback |
| [Sound engine](src/audio.js), [score codec](src/score.js) | Music, gesture sounds, compact link encoding |
| [Test suite](tests), [profiling](scripts/bench.mjs), [demo](scripts/film.mjs) | Verification and capture |

### Static hosting

Upload the contents of `dist/` to a static host. For a connected build use `npm ci`, `npm run build`, and the output directory `dist`. The base path is relative. Preserve the hierarchy and serve the folder at a URL with a trailing slash. No server logic, account system, API keys, paid services or database are needed.

Use HTTPS for clipboard access. Keep the included `licenses/` folder. Enable Brotli or gzip for scripts, CSS and HTML. Files under `assets/` have content hashes and can be cached immutably. Revalidate the HTML, icon, `plates/` and `prints/` so regenerated files are picked up. Navigation and shared scores live in URL fragments. No rewrite rules are necessary. A loopback link only works on a machine running this preview. Generate a new echo link on the public origin after deployment.

MOLT saves the most recent stroke per specimen, settings and discovery progress in local storage when available. A reset clears the current gesture and recenters the view. Reloading clears transient pigment and motion.

</details>
