# Local release verification

17 December 2026. The preview served Vite's production output from a loopback address. The development server was stopped before the final timing passes. No remote hosting or field data is involved.

## What passed

- The [browser test log](measurements/tests.txt) contains 46 passes, split evenly across Google Chrome and Playwright WebKit. Each project includes one HTTP test. The rest run in a browser. The final run used two workers and the live production preview on 4174. The [standard configuration](../playwright.config.js) starts a separate local preview on 4188.
- [Story tests](../tests/story.spec.js) cover the camera, sound graph, settings, chapter menu, focus, scrolling, keyboard, pointer, simulated touch, orientation, both outcomes and browser history. [Cinema tests](../tests/cinema.spec.js) cover all eight fresh URLs, interruptions, timing, holding, linked rhythms, the return trip and failure handling. The normal first visits reported no console errors, bad HTTP responses or third-party requests.
- An additional browser exercise used a simulated clipboard to verify both successful copying and the manual fallback after rejection. Both engines also accepted a twelve-beat recording, ignored the thirteenth tap and produced a link with twelve encoded values. These additional checks are separate from the 46 Playwright results.
- The compatibility checks deliberately remove WebGL, block the scene module and a font, or deny storage. A separate benchmark forces an actual WebGL context loss and restoration through the browser extension. The lifecycle check uses an additional full Chrome process to freeze and resume the page.
- A clean extraction with npm ci and npm run build produced byte-identical release files. All fourteen stills ship with the source. Separately, npm run prints regenerated them. Three chapter-five WebP files differed at the byte level. FFmpeg measured structural similarity between 0.999020 and 0.999999 for those three. The build uses the included files.

## Timing on Apple M5 Pro

ANGLE reported the Metal renderer. The CSS viewport was 1440 × 900 with emulated device scale factor 2. Automatic quality chose a 2135 × 1335 drawing buffer. The audio graph was running, with the output sink muted in automation. Each timing run first measured a blank page. The headless Chromium shell allowed 60 Hz and the installed headless Chrome allowed 30 Hz. Neither provided a 120 Hz baseline.

| Run with raw data | Browser version | Blank Hz | Chapter moves | Return via Back |
|---|---|---:|---:|---|
| [Chromium](measurements/chromium-audio.json) | 160.0.8195.19 | 60.0 | 10 | Yes |
| [Chrome](measurements/chrome-audio.json) | 159.0.8154.60 | 30.0 | 5 | No |
| [Chromium extended](measurements/chromium-extended.json) | 160.0.8195.19 | 60.0 | 30 | Yes |

The first two passes measured the six chapters without other test runs. An additional extended run overlapped the browser suite to check stability under load. The timing fix on the separate epilogue page affected only its HTML and its script. The measured chapter files remained byte-identical.

The first load used a new browser profile. The second revisited the site in the same context after about:blank. System and GPU caches were uncontrolled. First contentful paint includes the HTML. The interaction mark follows input binding. The scene mark follows the first JavaScript draw and font readiness. The browser can spend time on initial model construction and shader work after controls bind.

| Pass | First paint ms | Input bound ms | First scene ms | Transfer bytes | Longest load task ms |
|---|---:|---:|---:|---:|---:|
| Chromium cold | 92 | 42.5 | 423.6 | 308114 | 364 |
| Chromium warm | 12 | 9.6 | 273.1 | 3600 | 255 |
| Chrome cold | 60 | 26.2 | 385.0 | 308660 | 345 |
| Chrome warm | 20 | 10.3 | 293.0 | 3900 | 271 |
| Chromium extended cold | 68 | 22.3 | 381.3 | 308114 | 342 |
| Chromium extended warm | 20 | 8.4 | 270.0 | 3600 | 252 |

### Motion

The idle camera still moves. The drag pass uses alternating pointer sweeps. Journeys use the same chapter controls as a visitor, wait for the camera and URL to settle, and include a signal on the outward trip. Each phase excludes its first animation timestamp from the interval count.

| Phase | Seconds | Intervals | FPS | p95 ms | Worst ms | Over 50 ms | GPU p50 / p95 ms | Main CPU | Median draw calls |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Chromium idle | 8.00 | 480 | 60 | 16.8 | 16.8 | 0 | 3.02 / 3.15 | 11.21% | 29 |
| Chromium drag | 10.02 | 600 | 60 | 16.8 | 16.8 | 0 | 2.9 / 3.08 | 13.2% | 29 |
| Chromium navigation | 34.75 | 2084 | 60 | 16.7 | 16.8 | 0 | 3.54 / 4.62 | 13.28% | 30 |
| Chrome idle | 8.01 | 240 | 30 | 33.4 | 33.5 | 0 | 2.77 / 2.81 | 7.28% | 29 |
| Chrome drag | 10.02 | 299 | 30 | 33.4 | 33.5 | 0 | 2.81 / 2.82 | 8.94% | 29 |
| Chrome navigation | 19.25 | 577 | 30 | 33.4 | 33.5 | 0 | 3.21 / 4.56 | 9.04% | 29 |
| Chromium extended idle | 8.00 | 479 | 60 | 16.8 | 16.8 | 0 | 3.03 / 3.15 | 12.51% | 29 |
| Chromium extended drag | 10.01 | 600 | 60 | 16.8 | 16.8 | 0 | 2.84 / 5.34 | 8.45% | 29 |
| Chromium extended navigation | 104.20 | 6251 | 60 | 16.7 | 16.8 | 0 | 2.78 / 4.39 | 9.87% | 30 |

FPS counts browser animation callbacks. It cannot establish physical display cadence. GPU numbers use timer queries around one in thirty draw callbacks. CPU uses main-thread time divided by elapsed time. The JSON includes draw frequency, shader query timings and disjoint counters. An earlier [Chromium run](measurements/earlier-chromium.json) before the final history and accessibility fixes recorded one 133.4 ms interval in ten transitions. Occasional hitches are possible.

### Input, resources and recovery

| Run | Pointer moves | Event to draw end p50 / p95 ms | Heap MiB before / after | Restore ms | Draw calls frozen / after resume |
|---|---:|---:|---:|---:|---:|
| Chromium | 296 | 14.1 / 16.2 | 33.02 / 33.91 | 137.5 | 0 / 725 |
| Chrome | 296 | 30.2 / 32.1 | 32.96 / 33.68 | 166.5 | 0 / 696 |
| Chromium extended | 308 | 14.9 / 16.8 | 33.04 / 34.13 | 142.1 | 0 / 696 |

Latency starts at the synthetic event timestamp and ends at the next GL drawing callback's return. Heap samples follow forced collection and include retained timing arrays. GPU allocations and system memory are outside the JS heap. These repeated journeys are a bounded stability check. Longer sessions, thermal conditions and other drivers could produce different results.

## Issues found and fixed

- Early camera passes exposed intersections and cropped the foreground. The camera paths and portrait compositions were adjusted, and shader preparation was moved ahead of transitions.
- A call made just before moving could trigger an answer in a different chapter. The code now retains its origin.
- Keyboard focus in the chapter dialog could escape the intended control order in WebKit. The dialog now cycles through its controls.
- An early description and the alternative image could disclose a reveal. Both track the same state as the live scene.
- A visit to supporting material could reset an ending. The original history entry now owns the choice and reveal. The history and reveal problems have dedicated regression tests.
- A fresh recording reused its capture clock in the first frame of the response. That skipped straight to the end even though replay worked. The response now has its own elapsed time. A test that observed zero highlighted positions before the fix now observes all three, in order.

## Captures and limits

The gallery includes 13 desktop and seven simulated portrait views. The movie is a scripted pass through the production site using a stepped clock and an offline render of the score. FFprobe verified 3,252 H.264 frames at 1920 × 1200, 60 fps, and 48 kHz stereo AAC over 54.2 seconds. FFmpeg measured −19.9 LUFS integrated and −7.0 dBTP. It illustrates one path. The timing measurements above ran separately in real time. See the [audio checks](audio.md) for waveform, ending and stress results.

Mobile viewports, touch and wheel input were simulated. Physical phones, physical trackpads, retail Safari, accessibility software and headphone playback were not verified. Without WebGL2 the story uses still compositions. Very wide drags on narrow screens can move parts of a subject out of frame. A fresh tab starts a new visit. Sharing a link with another device requires hosting the build at an address both devices can reach.

## Reproduction

Use the [setup guide](../README.md). Run one timing job at a time against the production preview with no capture jobs running. Copy each report before reusing its output path.

```sh
BENCH_AUDIO=1 BENCH_SHELL=1 BENCH_CYCLES=2 npm run bench
BENCH_AUDIO=1 npm run bench
BENCH_AUDIO=1 BENCH_SHELL=1 BENCH_CYCLES=6 BENCH_OUT=.context/tmp/extended npm run bench
```
