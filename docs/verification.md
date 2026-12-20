# Verification and performance

Production preview on 17 December 2026, local time. Both runs used the Apple M5 Pro via Metal, 1440 × 900 CSS pixels and device scale factor 2. Auto was the default. The test uses a fresh browser profile, then revisits the page in the same profile. OS and GPU driver caches are uncontrolled. The host was local. Public network performance is unknown.

## Frame timing

The FPS column measures requestAnimationFrame intervals. GPU timings are sparse disjoint timer queries around the WebGL calls, approximately one sample per 30 animation callbacks. CPU is the Chrome DevTools Protocol renderer main thread time divided by wall time. The automated runs measured frame scheduling. They cannot measure physical display presentation.

| Browser and workload | Seconds | Frames sampled | FPS | p95 interval | Worst interval | Median GPU | p95 GPU | CPU |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Chromium shell · idle | 9.0 | 541 | 60 | 16.7 ms | 16.8 ms | 12.19 ms | 13.4 ms | 4.52% |
| Chromium shell · drag | 18.0 | 1079 | 60 | 16.8 ms | 16.8 ms | 12.1 ms | 12.57 ms | 8.27% |
| Chromium shell · navigation | 18.0 | 1080 | 60 | 16.7 ms | 16.8 ms | 11.21 ms | 12.45 ms | 5.46% |
| Chrome · idle | 6.0 | 179 | 30 | 33.4 ms | 33.4 ms | 16.33 ms | 18.05 ms | 2.45% |
| Chrome · drag | 12.3 | 369 | 30 | 33.4 ms | 33.5 ms | 15.74 ms | 17.64 ms | 5.25% |
| Chrome · navigation | 12.0 | 360 | 30 | 33.4 ms | 33.5 ms | 15.18 ms | 18.13 ms | 4.07% |

### Chromium shell 160.0.8195.19

- The blank page ran at 60.00 Hz. Sampled render scales were 2. The site submitted 11 draw calls in the last sampled frame.
- First contentful paint took 68 ms cold and 16 ms warm. The first scene submission took 139.8 and 68.5 ms. Input bindings were ready by 139.8 and 68.6 ms.
- Cold transfer including prefetch was 1,889,564 bytes. The largest cold program info-log call blocked for 5 ms. The cold document logged one 104 ms long task. JS stalls reflect only part of asynchronous shader compilation.
- 629 synthetic pointer moves took 13.3 ms at the median and 15.7 ms at p95 to finish the following draw callback. This excludes presentation and physical input delay.
- Across 17 drag passes and 6 navigation commands, post-GC JS heap changed from 3.42 to 3.95 MiB. Resident textures grew from 8 to 14 as the other three plates loaded. The shader program count stayed at 6.
- A separate full Chrome process recorded 0 draws while frozen and 264 after resuming. [Raw report](chromium.json).

### Chrome 159.0.8154.60

- The blank page ran at 30.00 Hz. Sampled render scales were 2. The site submitted 11 draw calls in the last sampled frame.
- First contentful paint took 52 ms cold and 24 ms warm. The first scene submission took 126.6 and 76.2 ms. Input bindings were ready by 126.7 and 76.3 ms.
- Cold transfer including prefetch was 1,889,864 bytes. The largest cold program info-log call blocked for 5.1 ms. The cold document logged one 93 ms long task. JS stalls reflect only part of asynchronous shader compilation.
- 370 synthetic pointer moves took 30.8 ms at the median and 32 ms at p95 to finish the following draw callback. This excludes presentation and physical input delay.
- Across 10 drag passes and 4 navigation commands, post-GC JS heap changed from 3.38 to 3.84 MiB. Resident textures grew from 8 to 14 as the other three plates loaded. The shader program count stayed at 6.
- A separate full Chrome process recorded 0 draws while frozen and 264 after resuming. [Raw report](chrome.json).

## Interpretation and limitations

The earlier [90-second stability run](auto-before.json) exposed an adaptive-resolution problem. Chrome maintained an almost exact 33.3 ms cadence. The controller kept reducing resolution to 0.85 without improving it. The revised logic treats regular 30 Hz intervals separately from irregular overruns. The blank-page control helps distinguish clock limits from rendering limits. The measured environments did not provide a 120 Hz animation clock. A 120 Hz frame has an 8.33 ms budget. GPU measurements alone cannot establish sustained 120 FPS.

The first-frame and interaction times are performance marks placed after the first draw submission and initialization. Tests used a local server, and each trace includes its own instrumentation overhead. Heap numbers include the probes and cached tables and exclude GPU memory. A bounded run cannot rule out every leak. The report records p95 and worst frames to make brief hitches visible.

## Reproduction

Run the commands below separately against the production preview, saving the JSON before the next run. Both use installed Chrome for the tab visibility test. The shell run additionally requires Playwright Chromium.

```sh
BENCH_DPR=2 BENCH_SHELL=1 BENCH_SECONDS=45 npm run bench
BENCH_DPR=2 BENCH_SECONDS=30 npm run bench
```

## Test scope

[All 50 test executions passed](test-results.txt) on the production build. The suite runs the same 25 cases in the Chrome and Playwright WebKit projects against an isolated preview. Each project runs 18 browser cases and seven Node checks, covering one binary asset test and six score tests. The score tests exercise checksums, timing boundaries, date-independent round trips, malformed inputs and preservation of strokes. The browser cases cover sound permission and waveform, keyboard and dialog focus, PNG pixel content, navigation and history, interrupted transitions, rapid actions, quality, system and explicit motion preference, paint and lighting, delayed loads, storage, touch, resizing, context loss, fallback behavior and echo links. A Chrome DevTools gesture supplies an actual two-contact event sequence in a simulated viewport. WebKit uses Playwright touch simulation for the single-contact checks. No physical phone, trackpad hardware, shipping Safari window or separate Android browser was tested.

The sound tests route the post-volume graph to a muted analysis node in the browser harness. [Separate audio measurements](audio.md) include signal levels and stress conditions. The demonstration is a frame-stepped Chrome rendition of the production site. The harness drives DOM controls, mouse and wheel input and advances animation and Web Audio timestamps. The score renders offline at 48 kHz. The final 29.6-second MP4 contains 1,776 H.264 frames at 1920 × 1200 and 60 fps, with stereo AAC. FFmpeg measured −19.5 LUFS integrated and −5.4 dB true peak. The movie is evidence of the design, choreography and sound. The live timing evidence is in the independent JSON captures.

## Failures found during development

- Clearing the first state texture with a nonzero alpha produced an unrequested burst. It now starts with zero flight energy.
- A pinch overwrote the saved stroke. The second contact now restores the pre-pinch recording and play state.
- Reset during travel originally cleared the source. State now follows the destination label. Quality changes before initialization also survive a delayed first plate.
- WebKit could send an entire fast swipe between frames. The recording now samples distance as well as time.
- A binary range check exposed 39 sites past the working sheet's 800-unit bound. Aligning the encoder and decoder to the source origin preserved the long tails. The test's bound stayed unchanged.
- The first shell lifecycle probe lacked Chrome's automation flag and could not query its test executable. The fixed harness reruns the separate real visibility transition.
- The test server initially encountered the preview lock on port 4173. Tests have a dedicated local port and Vite's separate-process flag.
- Independent motion review caught weak overlay contrast, a label collision, an indistinct plume, repetitive transitions and partial playback. The revised build protects the controls, isolates larger flying forms, varies trajectories per specimen and reconstructs the path of a recorded gesture. A second adjustment separates the two wing layers during flex.

## Remaining differences

The 2D fallback uses the same art and a smaller particle field. It has simpler shadows, depth and local disturbance. Auto resolution is heuristic. Fine increases the pixel budget but can cost frames on slower GPUs. Heavy zoom and simultaneous browser capture can introduce hitches. The renderer reconstructs transient graphics state after a context restoration. In-flight gestures and unsaved pigment can be lost. Local echo links require the preview to be running on the receiving device, or the same build on a shared origin. No public deployment was performed.
