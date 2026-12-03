---
name: video-making
description: Use when amier asks to make, plan, script, narrate, animate, score, edit or revise a video of any kind - a concept or proposal film, a boss video, an explainer, a demo, a promo, a training clip, a study of someone else's video - or talks about a video's storyboard, voice-over, captions, background music or render. Also when amier asks which video styles we have, to list the styles, or which style fits a new video (the catalog is styles/README.md). Says where past films, tools and lessons live, and how to start a new video without copying the old one's purpose or style.
---

# Video making

amier makes videos with AI sessions, mostly for the boss and clients.
Each video so far has its own folder and `STATUS.md` (or script file) with the full record.
This skill is a map to those records and the lessons from them. It is not a template.

## Past videos are a toolkit, not a template

The videos so far (as of 2026-11-24) are three narrated proposal films drawn from code in a dark 2D style, and a series of proof-of-concept showcase videos built from real drone footage plus one drawn animation.
They ran from about 1:30 to 3:30.
That is a history, not a default.
The next video may have a different purpose, audience, length, look or medium (live footage, screen recording, 3D, a light style, no narration, a different kind of music).
Let the brief decide, then reuse what fits and leave the rest.
When you reuse something from an old video, say what you reused and why it fits this one.

## Read first

Check each path still exists before relying on it.

1. `C:\Users\amierashraf.hadi\Desktop\AI storage\video-making\README.md`: the rules for filing, the "Engine lessons" (GPU capture, the Edge process leak, SVG vs three.js), and the index of everything kept.
2. The video records. Read the one closest to the new job, not all of them:
   - Solar farm film (the newest, started 2026-11-24): `C:\Users\amierashraf.hadi\Desktop\AI\Solar\video\STATUS.md`. Its `video\anim\README.md` is the most current guide to the animation engine, and `video\audio\kokoro_timed.py` times picture beats to single words.
   - DAMAi + BIDS security film: `C:\Users\amierashraf.hadi\Desktop\AI\DAMAi BIDS\video\STATUS.md`.
   - Change detection showcase videos, v1 to v6 (real footage plus HTML scenes, built with ffmpeg and Python): `C:\Users\amierashraf.hadi\Desktop\AI storage\ods-change-detection-poc\video\`, with each version's `-script.md` and the build scripts in `work\`.
   - Three-tier inspection film (the first one): `C:\Users\amierashraf.hadi\Desktop\AI\ytl proposal\video\STATUS.md`.
   - Add each new video's record to this list when you start it.
3. Music: `C:\Users\amierashraf.hadi\Desktop\AI storage\video-making\music-library\README.md` (how the scores were made, levels against the voice, how to render more).
4. Voice: the "Text to speech" section of the global `~/.claude/CLAUDE.md` (Kokoro in `C:\tools\kokoro`, how to write lines that sound human).
5. Ideas from outside: `C:\Users\amierashraf.hadi\Desktop\AI storage\video-making\reference-videos\` (each with a `report\` of what we learned).

Standing rules inside a film's `STATUS.md` (for example the BIDS alarm rules or "Railway-only things") belong to that film's product and story.
Carry one over only when the new video shows the same product or claim.

## Settle the brief

Lead with a concrete guess amier can correct, not an open question.
Cover purpose and audience, length, look and medium, voice and captions, music and sound effects, what must not appear, the source of truth (if there is one), and delivery formats.
For the starting guesses, read "The brief" section of the closest past record and offer its answers as guesses, never as assumptions.

## Pick the tools by the style, not by habit

The style catalog is `styles\README.md` in this skill's folder: every look we have, what each is best and not for, a sample, and a "pick by what the video needs" table.
When amier asks what styles we have, or which fits a new video, list them from it in one line each and recommend one with the reason.

| The video needs | Start from |
|---|---|
| One product or structure made to look solid and premium, an exploded view (style "Studio 3D explainer") | The three.js test shot: copy `C:\Users\amierashraf.hadi\Desktop\AI\threejs-test-shot\shot\`, and read its `STATUS.md` and the style's guide in `styles\` |
| Drawn 2D diagrams and hardware, precise labels | The film engine: `gen\` (stills from code) and `anim\` (scenes, timeline, frame capture) copied from the closest film |
| Real 3D camera moves, terrain, particles, glow | The same engine plus a WebGL (three.js) layer, as the "Engine lessons" describe; keep text in SVG on top |
| Real footage, screen recordings, photos | ffmpeg and Python, as in the change detection videos |
| Something none of these covers | Propose the tool with the reason, and get amier's OK before building |

When you copy the film engine, apply the "Engine lessons" to the copy before its first capture: the GPU flags in `anim\lib\cdp.js` and the Edge leak fix.

## Start the project

- One folder per video: `C:\Users\amierashraf.hadi\Desktop\AI\<Video name>\video\`, with the sources (proposal, deck, pictures) in the parent folder.
- Start its own `STATUS.md` at once: brief, owner decisions, where things are, each cut with what changed. Keep it current; it is how the next session continues without amier explaining again.
- Copy only the parts that fit the new brief, and say in `STATUS.md` what was copied from where.

## Steps used so far

The steps have varied by video. Across the films they included: brief questions, a style proof (first film only), the script or its outline, storyboard stills, reviews (a Codex `gpt-6-sol` manager-view debate, and once a product review by the ODS session), narration, animation (up to three parallel Opus lanes), music samples for amier to pick by ear, numbered cuts, then the boss's change rounds.
Script, storyboard and the brief always waited for amier's OK. Later builds sometimes ran ahead of amier's listening; when that happens, say so plainly.
Scale the steps to the job and say at the start which ones you plan to use and why.
From 2026-11-24 the reviews are the four gates in "Review gates" below.

## Review gates

Added 2026-11-24, from the solar farm film.
Use these for any video that goes to the boss or a client.
For a small internal clip, say at the start which ones you skip and why.
A reviewer never edits the video. Each gate ends with amier choosing which findings to take.

1. **Device facts, before the storyboard.**
   Write one line for each device or feature the video will show: what it does, for whom, and what it does not do.
   Take them from the source document and mark any line that is your own reading.
   Give the list to amier to pass to the person who owns the product.
   Why: on the solar film three of the four rework rounds were about facts (six AI modules cut to five, "exact spot" corrected to "alarm zone", homing in corrected to patrolling a zone).
   The proposal itself read the wrong way, so no outside reviewer could have caught them.
2. **Marketing view of the script, before any voice is recorded.**
   Codex `gpt-6-sol` at high, as a marketing copywriter for this kind of client.
   It asks: is this the right thing to say, in the right order and words?
   What is the one idea the viewer keeps? Does the close leave a mark?
   Does any phrase sound odd, repeat, or talk down to the viewer?
   Its leash: it may reword and reorder, but it may not add a claim the source does not make.
   It marks each line it proposes "same claim" or "new claim". New claims go to amier.
   Why: the big boss heard "your team" twice and found it odd, after the film was final. A wording change after recording costs a re-record and a new render.
3. **Customer view, on the script and storyboard.**
   Codex `gpt-6-sol` at high, as a busy manager at the client who is not an engineer and sees it once.
   It scores information, visuals, story, credibility, clarity, pacing and phone fit, frame by frame, and names its top five changes.
4. **Customer view again, on the first full cut.**
   The same reviewer, given a contact sheet of the finished file, the captions with their times, and the script.

Rules for gates 2 to 4:

- Gates 2 and 3 may be one Codex run with two separate sections.
- Give the reviewer the brief: purpose, audience, where the video is shown, and what must not appear.
  Without it, the three-tier review marked the film down for having no call to action, which amier did not want.
- Each review returns a ranked list, with Minors listed once, and an "Outside scope" list of at most three.
- Codex cannot hear. It reads the script and looks at frames. How a line sounds is still judged by amier's ear.
- Load the `codex-exec` skill before the run.
- Record the findings and amier's decision on each in the video's `STATUS.md`.

**Visual craft reviewers** (added 2026-12-01): for any video whose look is a selling point (Studio 3D explainer, a new style, a hero shot), run the agents `vfx-3d-reviewer` (mode `storyboard` on the stills, then mode `cut` on the first full cut) and `first-watch-viewer` on the same material, in parallel.
Give both the brief and the paths, never your own flaw list or an earlier score. Weigh the expert's findings against what the first-watch viewer noticed.

**First-watch rule** (added 2026-12-01; it applies to every review of a picture or cut, gates 3 and 4 and any persona or expert review):

- Tag every finding "a viewer notices it on first watch: yes or no". Lead with the yes items.
  Tell amier plainly which findings are polish he can ignore.
- Include one first-watch reviewer who sees the cut as a viewer would. Give it phone-size frames (about 390 px wide) and the contact sheet only: no 1:1 crops, no zoom, no pixel values.
- Zoomed expert passes (1:1 crops, 3 to 5x zooms, RGB readings) are for a final polish round, and only when amier asks for one.
- Never tell a re-reviewer its earlier score; it anchors the new one.
- Why: on the three.js test shot (2026-12-01, `C:\Users\amierashraf.hadi\Desktop\AI\threejs-test-shot\STATUS.md`) the expert personas scored 6, then 7, then 7 to 7.5 over three cuts.
  Most of their late findings were details no viewer sees, such as a pad edge at one pixel position or a rail colour value. amier called it nitpicking.
  The one persona that watched once on a phone had already said yes at cut 2.

## Rules that hold for every video

- Narration uses Kokoro with the voice `af_heart` (Heart) only, unless amier says otherwise for this video.
- If there is a source document, anything the video shows or says that is not in it is listed for amier's OK. Invented values are marked "Illustrative example".
- A change to an approved script or storyboard needs amier's OK first.
- Number every cut and never overwrite one.
- Check your own output before showing it: contact sheets of the picture, and listen to or measure the sound. Say what you did not check.
- At the first real render, check which steps run on the graphics card and which on the processor (`nvidia-smi`, the browser's renderer string), and tell amier. With frame capture on the card, a whole capture run was about 1.8x faster (Engine lessons); the H.264 encode stays on the processor on purpose, for the better picture under 16 MB.

## When the video is done

- File kept output in `ai storage` only on amier's word.
  A video-only project goes in `C:\Users\amierashraf.hadi\Desktop\AI storage\video-making\<video>\`, its music in `music-library\<video>\`, with a row in that README's index.
  A video made as one part of wider work stays in that project's own `ai storage` folder, with a pointer in the video-making README.
- A lesson that will matter for other videos goes into the video-making README ("Engine lessons" or the rules), not only into the video's `STATUS.md`.
- If this skill pointed somewhere wrong or missed something, fix the skill too.
