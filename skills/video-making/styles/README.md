# Video styles we have

The catalog of looks amier can pick for a new video. Started 2026-12-01.
When amier asks "what styles do we have?" or "which style fits this?", answer from this file.
List every style in one line each, then recommend one for the task with the reason, and name the runner-up.
A style is a toolkit, not a template: the brief still decides (see "Past videos are a toolkit" in `SKILL.md`).

## Pick by what the video needs

| The video needs | Pick | Why |
|---|---|---|
| A story about a system: equipment, alarms, people, a sequence of events, narrated for the boss or client management | Dark engineering film | Everything is drawn to order, labels stay sharp, and it scales to many scenes and 2 to 3 minutes |
| Proof that something works on real data, such as an AI result or a measured change | Real-footage showcase | Real frames are the evidence; drawn pictures would weaken the claim |
| One product or structure made to look solid and premium: what it is made of, how its parts fit, an exploded view | Studio 3D explainer | Real 3D shape, light and perspective that 2D drawing cannot fake |
| A mix (a story film with one hero 3D shot) | Dark engineering film plus one Studio 3D shot | The 3D shot is a WebGL layer in the film engine with SVG type on top (engine lessons 4 in the ai storage video-making README) |

## The styles

### 1. Dark engineering film

- Look: dark background, flat 2D drawings of equipment, drones, people and sites, drawn from code; cyan for sensing, amber for a finding; Heart narration with captions.
- Best for: narrated proposal and concept films of 1:30 to 3:30 for the boss and client management.
- Not for: showing real results, or a premium product close-up.
- Made with: the SVG film engine (`gen\` stills, `anim\` scenes and frame capture in headless Edge), Kokoro, code-made music.
- Effort: the biggest; storyboard, narration, animation lanes and review gates. Days.
- Sample frame: `C:\Users\amierashraf.hadi\Desktop\AI\Solar\storyboard\cut5-proposal\now\02-from-the-air.png`.
- Records: Solar (newest), DAMAi + BIDS, YTL three-tier; paths in `SKILL.md`, "Read first".
- Guide: not written yet. The Solar film's `video\anim\README.md` is the working manual.

### 2. Real-footage showcase

- Look: real drone footage and stills with measured results, HTML scenes for diagrams and cards, burned-in captions, Heart narration, an arc score under the voice. One drawn "blueprint" scene marked "Illustrative example" (v6).
- Best for: boss videos that prove a proof of concept on real data.
- Not for: anything without footage, or where footage frames may not leave the box (never send them to outside services).
- Made with: ffmpeg and Python build scripts, HTML scenes captured to video, Kokoro, code-made music.
- Effort: medium; most time goes into choosing clips and checking every number against its source.
- Sample frames: `C:\Users\amierashraf.hadi\Desktop\AI storage\ods-change-detection-poc\storyboard\v6\frames\`.
- Records: `C:\Users\amierashraf.hadi\Desktop\AI storage\ods-change-detection-poc\video\` (each version's `-script.md`, build scripts in `work\`).
- Guide: not written yet.

### 3. Studio 3D explainer

- Look: light, warm studio backdrop; a real 3D object made in code (three.js), parts lifting apart in an exploded view, labels pinned to the parts with level leader lines; a big title from frame 0; no sound needed.
- Best for: short hero shots (about 8 s) of one product or structure: what it is made of and how it fits together.
- Not for: photoreal shots (use real footage or an AI video service, amier's call), characters, or long stories on its own.
- Made with: three.js r187 in headless Edge on the RTX card, SSAA, GTAO, VSM shadows, procedural textures, an SVG type layer, `--search` to check the framing by measurement.
- Effort: an 8 s shot took one afternoon over four cuts; a second shot reusing the template should take much less.
- Sample: `C:\Users\amierashraf.hadi\Desktop\AI storage\video-making\threejs-test-shot\video\cut4.mp4` and `cut4-end-frame.png`.
- Record and template: `C:\Users\amierashraf.hadi\Desktop\AI\threejs-test-shot\` (`STATUS.md`, `shot\`).
- Guide: `studio-3d.md` in this folder (dos and don'ts with reasons, 2026-12-01).

## Adding a style

When a video creates a new look worth reusing, add a section here (look, best for, not for, made with, effort, sample, record, guide) and a row in "Pick by what the video needs".
Write its guide when the style is used a second time, or when amier asks.
