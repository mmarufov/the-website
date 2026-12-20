# Inside Fathom

This page gives away the ending.

## One sound that changes meaning

Noa hears her mother's private signal twelve years after the sinking of the Nereid. She follows it expecting to find a surviving transmitter. The call keeps getting closer. A calf her mother freed as a child has grown up and is still returning the family's knock. Noa can keep the exchange intact or change it, leaving room for the new calf to add something of its own.

The story takes three forms. The dive is the present tense, deliberately terse enough to read before the next move. Holding a scene finds a memory. The written log fills in what Noa couldn't bring herself to say at sea. Its details include a pair of boots in an empty coffin, an unopened cabin door and a child's drawing of the nick in the whale's fluke. The final instrument lets the visitor take the place of the person who taught the knock.

| Destination | What to try |
|---|---|
| [The signal](http://localhost:4174/) | Move the pointer, drag sideways and try a short tap. The front of the submersible sits in front of the title. |
| [The knock](http://localhost:4174/kelp/) | Send a pulse into the school. Watch where the fish turn. Hold still for the memory of waiting outside the door. |
| [The choir](http://localhost:4174/choir/) | A signal wakes the bells in order of distance. Look for the reflected light running down the arms. |
| [The wreck](http://localhost:4174/nereid/) | Find the radio dangling from a cable. Send the call again to hear the worn tape transport. |
| [The reply](http://localhost:4174/reply/) | Knock back. The motor cuts and a voice picks up the tune two octaves lower. A pale nick identifies the same whale on the ascent. |
| [The return](http://localhost:4174/surface/) | Choose to listen or to add a beat. The reply, music, timing and prose change. Try both. |
| [The logbook](http://localhost:4174/logbook/) | Read the six entries, with individually framed photographs and links back into the dive. |
| [The epilogue](http://localhost:4174/echo/) | Play a rhythm on the animal or the button. Stop for a little over a second, hear the answer, and replay it. |

## Visual references

Studying [Igloo](https://www.igloo.inc/) in motion and reading [Abeto's production case study](https://www.awwwards.com/igloo-inc-case-study.html) suggested giving each move its own foreground action. [Bruno Simon's world](https://bruno-simon.com/) encouraged detours with an immediate response. Here the sharpest change of scale happens while the camera swings over the roof of 07, passing the paint and machinery close enough to read them. The title recedes into the water and the room behind it grows into a corridor. Each new location gives the same signal a different effect.

The camera work drew on the ideas of [directing a scroll sequence](https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/), [designing a spatial camera path](https://tympanus.net/codrops/2026/07/07/building-a-scroll-driven-3d-gallery-using-a-blender-camera-path-with-three-js-and-gsap/) and [letting the interface carry narrative](https://tympanus.net/codrops/2026/01/09/the-spark-engineering-an-immersive-story-first-web-experience/). The implementation uses an authored curve and the browser animation clock.

## How the site works

The [generator](../scripts/pages.mjs) writes eight documents. The six chapters have the relevant prose, image alternative, chapter controls and previous or next links in their HTML. Any can open independently. Adjacent chapter links are handled by the same live renderer to keep water, camera, time and music continuous while the browser address changes. A long jump dips to dark. Browser history carries the current reveal and ending. A fresh visit starts with the premise intact. The log and epilogue load their own documents and JavaScript.

A Catmull-Rom path passes through the six sets. Between each pair is an additional shot with its own elevation, azimuth, roll, lens, framing and vehicle heading. Pointer motion changes the view, with an eased recovery after a drag. Mobile shots change the look target and working distance. A vertical swipe advances one shot, while a sideways drag explores the current one. Reduced motion removes the camera flight and freezes ambient movement.

Three.js supplies the WebGL2 renderer. All sculpted assets are built locally. A turned pressure hull and etched markings, acrylic canopy, equipment, pipes, motors and rotating propellers form the vehicle. The ship has a fractured hull, stanchions, decks, piping and radio. The whale's body comes from a loft through cross sections, with separate tubercles, pleats, eyes, pectorals and flukes. Its shader bends both the surface and normals. Three instanced draws animate 39 jellyfish. Their bell, frills, pigments and arms deform together. The underwater samples and models are original artistic interpretations.

### A frame

1. Advance the camera, input, musical state and visible sets. Prepare the next chapter's materials during browser idle time.
2. Draw the refracting surface and distant light from moving, layered noise. Render the nearest formations, schools, vehicle and 16,384 drifting specks into a depth target.
3. Extract highlights and blur them in two passes at one fifth the linear resolution. Combine them with view-dependent shafts, moving caustic patterns and subtle film grain.
4. For a transmission, reconstruct world positions from depth and the inverse camera matrices. The spherical front crosses real points in the scene. The jellyfish and fish react in their own local coordinates.
5. During a hold, replace the normal grade with depth contours, world-space sampling lines and a range dial. A separate fragment of prose appears. Release to return to the exact same place.

The surface and shafts are visual approximations. They do not solve water transport. Camera motion is authored rather than an unrestricted free dive. The alternative edition uses fourteen generated stills and keeps the text, navigation, choices and sound.

### An answer you can keep

The [epilogue](../src/echo.js) reuses the actual whale geometry. The skin's vertex deformation is shared with the story. A point shader sends a hot pulse from one end of the animal and a pale answer from the other. Each tap stores a relative interval in 25 ms units, with a cap of twelve taps. A short URL fragment represents the rhythm. No microphone, file upload or back end is involved. The recipient chooses when to play the signal.

The [audio notes](audio.md) describe the six movements, changing orchestration, physical sounds, headroom and acoustic timing. [Asset attribution](credits.md) lists technical and anatomical references.
