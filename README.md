# MOLT

An interactive natural history collection of imaginary moths. Brush the wings and their scales come alive as a smaller flock. A gesture is also a short piece of music that you can play back or send as a link.

## Run locally

Use a recent Node.js release supported by Vite 8. This build was made with Node 25.8.1 and npm 11.11.0 on Apple Silicon. The release assets are included, so a browser automation installation is unnecessary for the ordinary build.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [the local preview](http://127.0.0.1:4173/). For live editing run `npm run dev`. Serve the application over HTTP. Opening the HTML directly from disk prevents module and binary loading.

## Deploy when ready

Upload the contents of `dist/` to a static host. For a connected build use `npm ci`, `npm run build`, and the output directory `dist`. The base path is relative. Preserve the hierarchy and serve the folder at a URL with a trailing slash. No server logic, account system, API keys, paid services or database are needed.

Use HTTPS for clipboard access. Keep the included `licenses/` folder. Enable Brotli or gzip for scripts, CSS and HTML. Files under `assets/` have content hashes and can be cached immutably. Revalidate the HTML, icon, `plates/` and `prints/` so regenerated files are picked up. Navigation and shared scores live in URL fragments. No rewrite rules are necessary. A loopback link only works on a machine running this preview. Generate a new echo link on the public origin after deployment.

## Play and inspect

- Drag across either wing, tap a spot or hold the center. Sound is opt-in. Touch a second time with another finger to pinch.
- The left silhouettes select specimens. On a phone they sit above the artwork. The field guide contains sound level, rendering detail, motion, lighting, paint, print, sharing and reset controls.
- Press **Space** from the canvas to sustain. Use **←** and **→** to change species, **1–4** for direct access, **+** or **−** to zoom and **0** to pull back. The pointer guides close inspection. **E** loops the most recent gesture, **S** toggles sound, **D** switches darkroom lighting, **P** saves a print and **M** opens the guide. **Escape** closes the guide or returns to the neutral view. The logo goes home.
- The last six seconds of the latest stroke are kept per species in local storage, alongside settings and discovery progress. Reloading clears transient pigment and motion. Reset clears the current gesture and recenters the lens. State is optional. Without storage the current session still works.
- Copy echo link becomes available after a stroke. Only the specimen and quantized gesture travel in the fragment. Receiving a link starts a visual loop. It leaves local recordings intact and does not turn on sound. No microphone, analytics, third-party fonts or network audio are used.

## Reproduce and verify

Use installed Google Chrome and install Playwright WebKit with `npx playwright install webkit`. For the default asset generator also install the Playwright Chromium build, or use `CHROME=1` as below. The full generation pipeline needs a WebGL2 environment. The film also requires FFmpeg with libx264, AAC and ffprobe. All scripts run from the repository root.

| Command | Purpose |
|---|---|
| `CHROME=1 npm run generate` | Rebuild the five binary wing tables, five transparent fallback prints and paper grain. Rebuild the site afterwards. |
| `npm run build && npm test` | Run the production build on an isolated preview at port 4188 in Chrome and Playwright WebKit. |
| `BENCH_DPR=2 BENCH_SECONDS=90 npm run bench` | Measure the separate production preview at 4173. Run alone. Output goes to `.context/tmp/perf.json`. |
| `npm run stills` | Capture desktop and simulated phone frames of the preview in `.context/stills`. |
| `FPS=60 npm run film` | Record a scripted 29.6-second performance of the preview to `.context/tmp/demo.mp4`. The default is 30 fps. |
| `npm run film -- --smoke` | Exercise only the first 20 frames and verify both media streams. |

## Source guide

| Files | Responsible for |
|---|---|
| [HTML](index.html), [CSS](src/style.css), [symbol](public/molt.svg) | The stage, keyboard focus, responsive controls and graphic identity |
| [Main module](src/main.js) | Input, gestures, persistence, history, capture, navigation and orchestration |
| [Wing artwork](scripts/plates.js), [table generator](scripts/generate.mjs), [print renderer](scripts/prints.mjs) | Reproducible assets |
| [Stage](src/stage.js), [flight shaders](src/flight.js), [anatomy](src/body.js) | Camera, per-scale state, pigments, geometry and lighting |
| [Print renderer for lower capabilities](src/fallback.js) | Canvas2D playback |
| [Sound engine](src/audio.js), [score codec](src/score.js) | Music, gesture sounds, compact link encoding |
| [Test suite](tests), [profiling](scripts/bench.mjs), [demo](scripts/film.mjs) | Verification and capture |

## Further reading

[Technical notes and secrets](docs/inside.md) contain spoilers. See [verification and performance](docs/verification.md), [asset credits](docs/credits.md), [audio measurements](docs/audio.md).
