# Inside MOLT

This guide reveals the collection's secrets.

## A visitor's score

1. Start with sound enabled. Cross a single false eye slowly. The lift under the cursor becomes a swirl, followed by an elastic return. Listen for the stereo position and melodic change as you cross to the opposite wing.
2. Press the thorax and wait a little over two seconds. The wing material loses its fixed position. Some scales unfold as small paired wings. Keep holding to see a moving four-lobed orbit in Emberwing, a tide in Blue Hour, braided filaments in Moonveil or a revolving blossom in Rose Ash.
3. Trace a loop around the body in a single stroke. Passing about 332 degrees of accumulated rotation triggers a spectral flash and an extra musical phrase.
4. Turn on Paint with light and trace a shape. The colors persist after the flock lands, until a reset, change of specimen, paint toggle or refresh. Play the echo in the darkroom. Save a PNG at any point, including during flight. The image is composed from the live framebuffer with an imprint at its edge.
5. Visit all four species and let each land. Hold the heart for 2.5 seconds. Solstice, the fifth species, carries the radial sunburst. Subsequent visits remember the discovery if storage is available. The field guide's last line changes. A shared Solstice score can also open that plate in a fresh session.
6. In the guide, copy the link to a recording. The embedded score preserves the pitch locations and gesture, not a recording of the audio. Parameter variation, device speed and motion preference change the result.

## Building a specimen

The drawing tool uses cubic curves, layered margins, branching veins, concentric eyespots and seeded broken hairs. It renders the near and far wings separately into a 2× working canvas. The sampler perturbs the pigment lookup along the field of growth and walks a staggered lattice. Each site stores two 16-bit little-endian coordinates at 1/64-unit precision, a relief byte with one wing bit, and RGB. Y is measured from the top of the 800-unit source sheet and inverted about row 365. Only the right side is stored. The runtime unfolds a symmetric rest pose and assigns independent motion to both sides.

| Plate | Instanced scales |
|---|---:|
| Emberwing | 93,492 |
| Blue Hour | 112,184 |
| Moonveil | 80,938 |
| Rose Ash | 106,070 |
| Solstice | 92,176 |

The central body uses custom geometry, a comb of fine antenna branches, jointed legs, alternating abdominal segments and tapered strands. The cuticle, eyes, hairs and metal accents have distinct shader responses. A small amount of head tracking makes the animal follow a nearby visitor. The wing hinge has a phase offset and depth separation so the two layers can flex without intersecting at rest.

## A frame

1. Convert the current or replayed pen into specimen coordinates. Filter the lens, pan, body pose, pressure and sound. The view uses the same field of view for travel into the specimen. The camera distance changes as the lens moves.
2. Dispatch a full-screen GLSL pass over a 512 × 256 texture. Two half-float attachments hold displacement, flight energy, velocity and pigment memory. Read the previous pair and write the next. Forces combine a spring toward home with species-specific streamlines, the drag impulse and a sustained center field. The time step is capped after interruptions.
3. Read one site per instance. The wing shader combines the resting pose, flex, stored displacement, moving light band and arrival arc. A small subset articulates around a central hinge when lifted. Initial and target tables are resident together during navigation. Different site counts fade at the boundaries.
4. Reproject the moving scales onto a quarter-size paper mask. Two separable passes soften the resulting shadow. Draw the foreground in the final perspective. The shadow and interference colors are artistic approximations. There is no ray tracing.
5. Pause on hidden tabs, clear volatile textures on graphics restoration and keep decoded plates for reuse. The archive is bounded to five species. The active plate loads first. Devices without a suitable render target use transparent WebP prints with localized Canvas2D displacement, color, particles, sound and replay.

## Gestures and music

A stroke samples both elapsed time and travel distance. This catches fast movements between browser frames. Timed hits and a virtual pen then replay against the six-second loop. The codec prioritizes endpoints and attacks and distributes the remaining samples over changes in trajectory, speed and pressure. Each point occupies seven bytes. A version and CRC-16 allow the decoder to reject a damaged score. A maximum of 160 transmitted points fits in 1,498 unpadded URL-safe characters. The input record remains local until a visitor copies a link.

The score runs on a separate Web Audio clock. See [sound design](audio.md) for pitches, variation, routing and verification.
