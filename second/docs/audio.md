# The sound of Fathom

This page reveals the ending.

The family signal rises from E flat to F, then rests on D flat. A contact at the door becomes a knock on metal and finally a living voice. The gaps are the part of the phrase the listener can recognize even when the timbre changes.

[The score](../src/audio.js) contains 48 written measures for six locations, with separate inner lines and variations on repeat. The surface begins with a bowed ensemble and soft piano. An eight-pulse figure passes through the kelp. Glass overtones take over in the drifting choir. At the wreck the pulse slows and an old recording colors the transmitter with flutter, hiss and a mechanical latch. In the abyss the motor cuts, the orchestra thins and the reply slips into the foreground. A rising upper line and all the inner voices return in the light.

## Performing the signals

| Action | Timing from trigger |
|---|---|
| Human call | Attacks at 0, 0.46 and 0.92 s. The third note sustains for 1.16 s. |
| Adult reply | 0, 0.61 and 1.22 s, two octaves below. Two other voices join the release. |
| Add a beat | A fourth tap at 2.30 s. The calf answers at 3.05, 3.51, 3.97, 5.25 and 5.63 s. |
| Listen | The music recedes. The calf taps at 1.12, 1.58 and 2.04 s. |

Everything is synthesized with Web Audio. There are no recorded samples, microphone requests or third-party audio licenses. The whales are fictional voices made with gliding oscillators, breath noise and two moving resonances. The room response contains early reflections and a seeded stereo tail. Two filtered echoes outside the room separate the transmitter in space. The motion of the craft controls water noise, stereo position and bubbles. The compressor and soft ceiling precede the visitor's volume control.

The browser creates the graph only on activation. Muting and hiding the page fade the output and then suspend the live context. A separate audio clock lets the film render the same score with consistent timing. Pass an OfflineAudioContext as context and a function returning elapsed seconds as now to the Sound constructor. After enable(), advance that clock before each tick and scheduled interaction, then call startRendering() once.

## Checks

[Run the test script](../scripts/test-audio.mjs) from this project with installed Google Chrome and Playwright WebKit. Omit --wav for assertions only. Set WAV_DIR to change the destination.

```sh
WAV_DIR=../.context/tmp/second node scripts/test-audio.mjs chrome --wav
WAV_DIR=../.context/tmp/second node scripts/test-audio.mjs webkit --wav
ffmpeg -nostats -i ../.context/tmp/second/chrome-journey.wav -af ebur128=peak=true -f null -
```

Both headless browsers passed checks for initial silence, user activation, a live post-volume waveform, pause, mute and resume. The harness used a silent output sink and invoked the visibility handler directly. Offline checks measured stereo energy, the frequencies of the calls and both endings, headroom and a fade to silence. The stress case requested a chapter change and all four basic interactions every frame at 60 steps/s plus a new ending every twentieth frame. Internal rate limits remained active.

The following results come from 48 kHz stereo offline renders on December 17, 2026. Full volume was used throughout each test until a final fade. Normal playback defaults to 80%. FFmpeg measured integrated loudness and true peak on the exported 16-bit PCM files.

| Sequence | Duration | Chrome | Playwright WebKit |
|---|---:|---:|---:|
| Call and reply | 9 s | −17.6 LUFS, −5.2 dBTP | −17.6 LUFS, −5.2 dBTP |
| Six locations with interaction | 49 s | −17.8 LUFS, −4.7 dBTP | −17.8 LUFS, −4.8 dBTP |
| Both endings | 14 s | −17.5 LUFS, −6.8 dBTP | −17.6 LUFS, −6.8 dBTP |
| Rapid requests | 11 s | −12.2 LUFS, −3.5 dBTP | −12.2 LUFS, −3.5 dBTP |

The first journey mix measured −13.9 LUFS in Chrome. Reducing the wet level, lifting the room's low cut and rebalancing the low voices made space for the signal. The final journey had an 8.9 LU loudness range. Offline levels do not measure output latency, physical playback or headphone perception.
