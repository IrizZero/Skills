# Studio 3D explainer - guide

A short hero shot of one product or structure, made as real 3D in code (three.js), on a light studio backdrop: parts lift apart, labels pin to them, a big title holds the frame.
Written 2026-12-01 from the three.js test shot (four cuts, five persona reviews). The record with every number and picture is `C:\Users\amierashraf.hadi\Desktop\AI\threejs-test-shot\STATUS.md`.
Each rule says why, so you can judge when it does not fit.

## When to pick it

- Do: one object or structure, what it is made of, how parts fit (exploded view), about 5 to 10 s, a premium product look.
- Don't: photoreal scenes (use real footage or ask amier about an AI video service), people or characters, long stories (put one 3D shot inside a Dark engineering film instead).

## Start

- Copy `C:\Users\amierashraf.hadi\Desktop\AI\threejs-test-shot\shot\` and `vendor\` into the new project folder, `C:\Users\amierashraf.hadi\Desktop\AI\<name>\video\`. Start a `STATUS.md` at once.
- Reuse the vendored three.js (0.187.0, MIT). Downloading another version needs amier's OK, because every download does.
- Write the shot as a pure `seek(t)`: no clock, no `Math.random` (use `mulberry32`). That makes any frame repeatable and any capture order safe.
- Run the reviewers on the first stills (see Review). Storyboard time is the cheapest moment to fix light, framing and models.

## Light

- Do: key light 40 to 45 degrees up, at a camera-side three-quarter angle, about 60 to 70 degrees off the object's main axis.
  Why: in cut 3 the key ran along the track, every face turned to the camera went dark, and the rail read as a black bar. In cut 4 the key still sat too close to that axis (18 degrees), and the sleeper beds turned into black ruts.
- Do: a cool fill from camera-right at about a third of the key, and a rim light from behind to separate edges from the backdrop.
- Do: environment light 0.35 to 0.4 overall, with `envMapIntensity` 2 to 3 on metal only, so metal has something to reflect.
- Don't: high noon light with strong environment fill (cut 2: grey on grey, the layers did not separate).
- Do: give each layer its own value (dark rails, mid ballast, light concrete, warm base). The eye reads layers by value before colour.

## Models and materials

- Do: real section shapes, lofted or extruded with chamfers. The waisted, tapered sleeper made it read as concrete; the plain rounded box read as Lego.
- Do: small bevels on slabs and blocks. A hard edge reads as cardboard.
- Don't: light cubes as small parts on big parts (they read as studs), or one bent tube on a black square (read as question marks). Make small parts darker or lighter than what they sit on, and shape them.
- Do: procedural textures with metric UVs and a random offset per copy, repeating no tighter than about 0.8 m.
- Do: for gravel or stones, instanced convex shapes with a narrow colour range (lightness about 0.33 to 0.43) over a mid-grey core. Light chips over a black core read as salt and pepper.
- Don't: let small parts cast shadows onto big parts in an exploded view. The clips' shadows on the sleepers read as dirt.

## Shadows and occlusion

- Do: `VSMShadowMap` (radius about 9, 20 blur samples) for soft edges. `PCFSoftShadowMap` was removed in r187.
  With SSAA the one shadow map serves every jittered sample, so PCF edges stay hard.
- Do: a soft contact-shadow plane under the base. Don't: a shadow-catcher floor, which shows the shadows of floating parts as smudges in empty space.
- Do: GTAO radius about 0.15 m, blend 0.6 to 0.85. A wider radius darkens every gap.
- Watch: a lifted layer's shadow on the layer below reads as a flat grey decal unless its edge is wide (aim for 40 to 60 px).

## Framing: measure it, don't eyeball it

- Do: run `node shot\capture.js --search`. It grid-searches the end camera and rejects any pose where parts overlap on screen, the stack leaves the safe box, or anything comes near the title.
- Do: check the whole hold (every time from when the labels start to the end), not only the last frame. A pick that was clean at the end overlapped from 2.5 to 7 s.
- Do: test part outlines with about 10 px clearance, not part centres (cut 4 still had a pad resting on a sleeper edge).
- Do: keep about 110 px between the title block and the object, not 30. The rising rails crowded "layers." in cut 4.
- Do: a lower end camera (16 to 20 degrees) to stop exploded layers overlapping on screen. A higher camera adds overlap.
- Don't: let the object touch an edge (a tangent reads as a mistake). Either keep a margin or bleed it on purpose by 80 px or more.
- Watch: the object's height limits how big it can be; shorter lifts let the camera push in.

## Motion

- Do: the title on screen on frame 0. Messaging apps use frame 0 as the thumbnail.
- Do: the camera already moving on frame 0 (an ease-out), with a slow linear orbit and push running to the last frame. An ease-in from rest reads as a dead start, and an eased stop reads as a freeze.
- Do: the camera pull-back leads the lift, so the top layer never leaves the frame.
- Do: lift layers top first, about 2 s each, 0.3 s apart.
- Do: start labels once the layers settle. Order: ring locks on, the line draws, the chip appears as the line arrives, then the word wipes in with the same eased 0.3 to 0.4 s for every label.
- Don't: leave a lull longer than about 1 s, or let a label appear before its line.

## Type and graphics

- Do: title about 124 px, labels 40 to 42 px, kicker and note at least 36 px. At 390 px wide (a phone) that keeps labels near 8 px; the kicker and note at 30 px were unreadable.
- Do: evenly spaced label rows (about 124 px) and leaders with a short stub, a diagonal and a level run into the chip. Leaders at 2.5 px.
- Do: one bright accent (cyan #13bcd8) for dots and rings with a dark halo, so they pop on grey. A darker teal for accent text on the light background.
- Don't: fade chips in through grey (they look disabled); show them solid.
- Trap: an SVG presentation attribute set from code loses to any CSS rule for the same property (the kicker animation never rendered). Animate through `style` or leave that property out of the CSS.

## Capture

- `node shot\capture.js --stills 0,2,4.6,7.9` for checks; `--video --name cutN` for a cut (never overwrite a cut).
- Check the renderer string names NVIDIA (the capture prints it), and that no `msedge` with `azti-anim-tjs` is left after the run.
- Measured: 165 to 210 ms per frame at 3840 x 2160 with 16 samples per pixel, so an 8 s, 60 fps shot takes about 1.5 to 2 minutes, and the file is 10 to 15 MB at CRF 14. The screenshot path is the bottleneck, not the drawing.
- Check the frame hashes the capture prints: identical neighbours are allowed only where nothing moves.
- Make two contact sheets (every 12th frame) and look at them before sending.

## Review

- At the storyboard stills and the first full cut, run `vfx-3d-reviewer` and `first-watch-viewer` in parallel. Give them the brief and paths only: no flaw list, no earlier score.
- Lead with what a viewer notices on first watch. Treat the rest as polish amier may skip.
- Stop when the first-watch viewer says yes and the expert's remaining items are all "first watch: no". On the test shot that point came at cut 2 or 3; cuts 3 and 4 were polish.

## Effort, from the test

- About an afternoon from nothing to cut 4, including the engine.
- A new subject on the template: about an hour for the model and textures, then 2 or 3 cuts.
- Reading and checking take the time; the writing and rendering are fast.
