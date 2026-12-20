# Sound and tuning

The instrument lives in [src/audio.js](../src/audio.js). All voices, the movement of the air, the two-channel room response and the score are generated locally with Web Audio. There are no audio samples, remote services, microphone requests or external audio licenses.

## Musical design

Five species share the same notes in different orders. A visitor can play across a change without abruptly leaving the harmony. The bass changes the perceived center. Each species has its own high partial, breath resonance and three-note response during a pause.

| Species index | Bass | Note order | Air resonance |
| --- | --- | --- | --- |
| 0 | D2 | D F G A C | 920 Hz |
| 1 | G1 | G A C D F | 1780 Hz |
| 2 | A1 | A C D F G | 1250 Hz |
| 3 | C2 | C D F G A | 690 Hz |
| 4 | F2 | F G A C D | 2100 Hz |

- **At rest** a reed and a small choir sustain a chord. Each voice has its own slow amplitude and pitch modulation. After a pause the specimen answers in three soft attacks.
- **In motion** the brush excites filtered air. Its direction sets stereo position, height and zoom open the filter, and pressure exposes a bowed harmonic. Short grains draw closer together as the brush speeds up.
- **On contact** a brief friction sound precedes the decay of a struck, slightly inharmonic plate. Height and distance from the body select the key. Replaying the same location repeats the pitch. Dense sequences attenuate themselves.
- **During a change** two filtered streams cross in stereo. A low pitch rises to meet the incoming bass. A second, falling bass punctuates the dispersal about 0.95 seconds in. Five attacks sketch the destination as it reassembles. Starting the next transition fades the previous gesture, including unplayed attacks.
- **In the room** the first 23 ms of the stereo impulse are silent to preserve the direct sound's location. A low-passed single echo returns only to the room. A compressor and soft ceiling protect against coincident releases. The final volume control follows both.

## Integration

Import the named class `Soundscape`. No graph is built until a user gesture calls `await enable(true)`. The boolean result indicates whether the context is running. Calling `enable(false)` fades the master before closing the context. The constructor's default gain is 0.7. Closing and reopening retains the selected species and gain.

| Method | Inputs |
| --- | --- |
| `volume(value)` | Linear gain, 0 to 1 |
| `hover()` | A quiet control tick, limited to one per 85 ms |
| `strike(x, y, power)` | Coordinates from -1 to 1 with positive Y up, power from 0 to 1, minimum interval 44 ms |
| `motion(x, y, speed, press, zoom)` | Called each frame. Normalized speed and pressure, zoom from 1 to 3. Parameter updates are smoothed on the audio clock |
| `change(index)` | Selects the species even while muted. Call at the start of a transition |
| `secret()` | Plays a rising 12-note phrase, limited to once per 2.5 seconds |
| `visibility(visible)` | Suspends or resumes the live context |

## Isolated measurements

December 17, 2026. Local Playwright sessions at 48 kHz. A test-only stereo tap after the master captured 16-bit PCM while a zero-gain sink kept the computer quiet. FFmpeg's EBU R128 filter measured integrated loudness and true peak. The gain was set to 1 for each test, then faded to zero. Each row is an individual run. Noise and reflection tails vary between sessions.

| Headless test | Capture | Integrated | True peak |
| --- | ---: | ---: | ---: |
| Chrome, stationary pointer | 12.97 s | -19.0 LUFS | -7.3 dBTP |
| Chrome, strikes, motion, all species, ending | 23.38 s | -16.6 LUFS | -2.5 dBTP |
| Chrome, 100 changes spaced by 57 ms timers plus rapid hits | 10.33 s | -12.4 LUFS | -2.1 dBTP |
| Playwright WebKit, simultaneous strike, change and ending | 1.45 s | -14.4 LUFS | -3.0 dBTP |

Each test checked that calls before activation left the context uncreated, the enable button started audio, visibility controls suspended and resumed the context, disabling closed it, and the next activation worked. The master gain read zero after 490 ms at zero volume. No measured run crossed full scale. These are digital measurements in automated browsers. They do not measure headphone perception, device output latency or physical iPhone playback.

An earlier attempt timed out when the shared development server reloaded the test page. An isolated local server removed that interference. A parse error during revision of the idle response was fixed before rerunning the four scenarios. The temporary capture harness used a deprecated ScriptProcessorNode for metering only. The shipped audio graph runs with native oscillators, buffer sources, filters, panners and built-in effects.
