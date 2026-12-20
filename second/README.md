# Fathom

A pilot recognizes a knock from her childhood at the bottom of the sea. Follow her dive, hold the water still to read a memory, then decide how to answer.

![Submersible 07 beneath a school of fish on the Faroe Shelf](docs/images/dive.jpg)

Six chapters, an illustrated logbook and a playable epilogue. [MOLT](../README.md) runs independently at the repository root.

## Run

From the repository root, use Node.js 22.12+ and npm. All release assets are included.

```sh
cd second
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

Open [the local preview](http://127.0.0.1:4174/). For live editing, run `npm run dev -- --host 127.0.0.1 --port 5174`. If the local production preview is already running, skip starting a second one on that port. Visit the page over HTTP. ES modules will fail when launched via a file URL.

## Play

| Midwater drift | Eastern escarpment |
| --- | --- |
| ![A transmitted signal lights the bell and arms of a jellyfish](docs/images/pulse.jpg) | ![Holding the scene reveals a memory over a sonar view of the wreck](docs/images/memory.jpg) |

- Scroll, swipe vertically, click the bottom arrow or press an arrow key to travel. Drag sideways to look around. Use the chapter index or the marks along the right edge to jump. Back and Forward work between chapters.
- Press **S** or choose Sound for the score. Sound always starts off in a new document. The Chapters menu has volume, motion and detail controls. The browser stores these preferences locally when permitted.
- Tap the water, use the round control or press **Space** for a signal. Hold the water still or hold **H** for a memory.
- **M** opens Chapters. **1** through **6** select chapters. **Home** restarts, **End** visits the last chapter, **L** opens the matching log entry and **Escape** dismisses the menu.
- The epilogue can turn up to twelve taps into a link. The fragment carries only the gaps between taps. Audio, names and microphone input are never recorded. A loopback link is usable on this machine. Sharing with somebody on a different machine needs a shared host.

## Deploy

Run `npm ci` and `npm run build` from this folder. On a Git-connected host, set the project root to `second` when using this workspace's repository. Publish the contents of `dist/` at the origin root over HTTPS. Use a host that serves a directory's index.html at its trailing slash URL. Preserve the eight HTML documents and the assets, stills and licenses directories. Do not rewrite every request to the home page.

The site is static. It requires no keys, database or remote runtime services. Cache the hashed assets immutably. Revalidate HTML and the unversioned mark and stills. Serve JavaScript modules with a JavaScript media type. HTTPS enables clipboard support. A selectable link is offered when clipboard access fails.

## Edit

| File | Purpose |
|---|---|
| [Story](src/story.js) | Chapter names, short story, log entries and endings |
| [Page generator](scripts/pages.mjs) | Eight actual HTML documents and accessible controls. The build regenerates them. |
| [Director](src/main.js) | History, interaction, momentum, reveal state, settings and recovery |
| [Stage](src/scene.js) | Camera paths, light cues, lettering, blocking and working resolution |
| [Water](src/water.js) | Light shafts, surface, glow, scan and memory passes |
| [Marine life](src/life.js), [jellies](src/jellies.js), [whales](src/whales.js) | Procedurally animated ecosystems |
| [Vehicle](src/submersible.js), [wreck](src/wreck.js) | Generated meshes, paint, fittings and materials |
| [Sound](src/audio.js), [epilogue](src/echo.js) | Score, acoustic responses and rhythm links |
| [CSS](src/style.css), [logbook](src/book.js) | Screen, responsive controls and reading layout |

## Generate and verify

Install Google Chrome, then run `npx playwright install chromium webkit` for automation. Print generation needs WebGL2. The film requires FFmpeg with libx264, AAC and ffprobe. The browser suite uses port 4188. Finish the MOLT tests first. Run timing passes separately from capture. The benchmark, film and gallery expect the production preview above.

| Command | Result |
|---|---|
| `npm run pages` | Regenerate the HTML from the story and templates |
| `npm run prints` | Start a temporary local renderer and regenerate fourteen original WebP stills. Rebuild after changing them. |
| `npm run build && npm test` | Run the Chrome and WebKit projects against a separate preview |
| `node scripts/test-audio.mjs chrome` or `node scripts/test-audio.mjs webkit` | Check the live graph and render four stereo test pieces offline |
| `BENCH_AUDIO=1 BENCH_SHELL=1 BENCH_CYCLES=2 npm run bench` | Time the outgoing and return journeys in Chromium |
| `BENCH_AUDIO=1 npm run bench` | Time the outgoing journey in installed headless Chrome |
| `npm run capture` | Save the PNG gallery |
| `FPS=60 npm run film` | Record a 54.2-second browser performance. Omit FPS to render at 30 fps. |

Preview captures are stored under the workspace's .context folder. The movie and performance JSON use .context/tmp/second. When extracted on its own the project creates local output folders. `study.html` is the local print studio and is excluded from the release.

[Production verification](docs/verification.md) · [Original assets and licenses](docs/credits.md) · [Story and engineering notes with spoilers](docs/inside.md) · [Sound measurements](docs/audio.md)
