---
name: cuco-studio
description: Make videos with CucoStudio through its connector tools — turn an article, a link, a script, notes, images or clips into a narrated video in a chosen style, and render it on the user's Mac with After Effects. Use ANY time content should become a video, a storyboard (sections of text + media) should be built or edited, a style should be applied, or a story should be rendered again in another style. ALSO use whenever the user refers to an existing video/story/script of theirs ("my new cucostudio video", "my video called X", "the latest cuco project") and wants it read, reviewed, proofread, summarized or edited — those live in the app, find them with project_find, never search the filesystem. Triggers — "cuco", "CucoStudio", "make a video from this article/post/link", "turn this into a video", "use this style", "my video", "review/proofread the script", "check the grammar of my video", "render it again in another style", "add these images to my video", "explainer / educational video", "animate how X works". Read BEFORE calling video_render or storyboard_edit.
metadata:
  requires: [ae]
  optional_tools: [explainer_render]
---

# CucoStudio: stories into videos

CucoStudio turns a **story** into a **video**. You drive it with tools; the user never needs a
terminal, and you never touch CucoStudio's folders yourself.

| Thing | What it is | Tools |
|---|---|---|
| **Story** (project) | an ordered list of **sections**. A section = a short text (the narration, voiced by CucoStudio at render time) + optional media (images, video), or its own recorded clip | `project_find`, `project_create`, `storyboard_get`, `storyboard_edit` |
| **Media** | images / video / audio brought into a story from a URL, a local path or inline bytes | `media_import`, `media_probe`, `media_frames` |
| **Style** | a motion-design look (an After Effects template): palette, type, layouts, motion | `style_list`, `style_get`, `style_add`, `style_probe` |
| **Version** | the story rendered in a style: an immutable `.mp4`. A different style or an edited script = a **new** version | `video_render`, `video_get`, `job_wait` |

Never re-render "the same version": every `video_render` makes a new one, and old versions stay
for comparison.

Every new story starts with one **empty version** (`PENDING`, no style). CucoStudio creates it as a
placeholder; it isn't a render, and nobody started it. Yours are the `version_id`s that
`video_render` returned.

## Start of every session

1. `app_status()` — read `after_effects` (installed / running / connected / busy), `transcription`,
   `styles_home`. If a call fails with `CUCO_NOT_ACTIVATED`, CucoStudio isn't activated on this Mac:
   ask the user to open CucoStudio and activate their license, then retry.
2. **After Effects not connected?** Rendering and every `style_*`/`ae_*` tool that needs AE fails
   with `AE_NOT_CONNECTED`. Tell the user plainly: *"Please open After Effects — CucoStudio's panel
   loads with it — and tell me when it's up."* Then call `app_status()` again.
   - AE running but still not connected: the panel only connects if CucoStudio was already
     running when AE started. Ask the user to quit and reopen After Effects.
   - Meanwhile keep working: the script, the media and the style choice don't need AE.
3. **AE busy** (`AE_BUSY`): a render is using After Effects. Wait for it (`job_wait` on that
   render's `job_id`, or tell the user) and retry. Agent AE operations never queue.
4. **Low disk space?** `app_status` → `disk`. If `low` is true, tell the user how much is free
   before rendering: After Effects' cache can write tens of GB in one render, and a full disk fails
   it with export error 9988. Clearing the cache affects all their projects, so ask first. (No
   `disk` field: an older CucoStudio. After a 9988 error, ask the user to check free space.)
5. Did the user ask to go **step by step**? Then use checkpoints (below).

## Recipe: "make a video from this article, in style X"

**1. Read the source.** Use your host's own web tools (web fetch / browser) to read the article.
Pull out: the one-sentence point, the beats in order, the facts and quotes worth saying, and the
**image URLs** worth showing (hero image, figures, photos) with what each one shows. If you can't
fetch, ask the user to paste the text. Pasted notes, a script or a transcript work the same way.

**2. Choose the style.**
```json
style_list {"query": "X"}
style_get  {"style_id": 12}
```
`style_get` returns the palette, fonts, aspect ratio, fps, the `shot_list` (per shot: `chars` =
text capacity, `frame` = media slot size) and **poster frames as images — look at them**. No match?
`style_list {"include_catalog": true}` lists public styles; install one with
`style_add {"catalog_id": "…"}` (a job: `job_wait`). If several fit, show the user two or three by
name and let them pick. Read "Read the style before designing for it" below.

**3. Write the script as sections** (rules in "Writing the storyboard"). One section ≈ one shot ≈
1–2 spoken sentences, sized to the style's `chars`.

**4. Create the story.**
```json
project_create {"name": "How octopuses think", "default_style_id": 12,
                "sections": ["Octopuses have nine brains.", "Two-thirds of their neurons live in the arms.", "…"]}
```
The result lists each section's `id` and the `revision`. Keep the ids.

**5. Bring in the pictures.** One call per image, attached to its section:
```json
media_import {"project_id": 41, "url": "https://example.org/img/octopus-arm.jpg",
              "attach_to_section_id": "sec_7f2…"}
```
URL imports run as a job: if the result says `"status": "working"`, `job_wait` its `job_id`.
Local files use `"path"`; small generated images can go inline with `"data_base64"` + `"filename"`.
Match media to the style's media slot aspect (`frame`), and leave sections that need no picture
text-only. Never copy files into CucoStudio's folders — `media_import` is the only way in.

**6. Checkpoint (step-by-step mode only).**
```json
app_checkpoint {"message": "Script and pictures are in — have a look before I render.", "project_id": 41}
```
Then `job_wait` it and follow the answer (see Checkpoints).

**7. Render.**
```json
video_render {"project_id": 41, "style_id": 12}
→ {"version_id": 388, "job_id": "arr_388", "status": "QUEUED"}
job_wait {"job_id": "arr_388", "wait_seconds": 45}
```
Renders take minutes (longer stories and heavy styles longer). Keep calling `job_wait` until it
is done; tell the user once that it's rendering instead of narrating every poll. To stop it:
`job_cancel`.

**8. Look before you announce.**
```json
media_frames {"version_id": 388, "count": 8, "sheet": true}
media_probe  {"target": "<video_path from video_get>", "audio_levels": true}
```
Check: every section's picture landed where intended, text is readable, nothing cropped badly, and
the narration is not silent (`likely_silent: false`; see Narration). Fix and render again if not.

**9. Show it.** `app_show {"version_id": 388}` brings CucoStudio to the front on the new version.
Tell the user what you made (style, length, sections) and offer the next step: other style, a
shorter cut, different pictures.

## The user's existing videos

"My new cucostudio video", "my video *How To Make A Style*", "the latest one": these are **stories
in the app**. Never search the filesystem, Spotlight or writing apps for them.

```json
project_find {"query": "motion designers"}      // fuzzy by name, newest first
project_find {}                                  // 10 most recent ("my new video")
storyboard_get {"project_id": 162}
```
- **Several matches?** Users keep variants (`…-written`, `…-recorded`). Say which one you read, or
  ask if it matters.
- **Section numbers are the shared vocabulary.** Refer to `[n]` (1-based, in order) when reviewing,
  so the user can find the line in the app.
- **Check how each section is voiced before proposing text edits.** `origin: "text"` → the text IS
  the narration, so edits change what is said. `origin: "audio"`/`"video"` with a `clip_id` → the
  text is aligned to a recording; editing it changes the captions, not the voice, so flag fixes
  that would make captions disagree with the recording.
- Proofreading or reviewing only needs a read. Change the story only when asked.

## Editing a story safely

The user edits stories in the app between your edits. Every change is a small op addressed by
section id, applied all-or-nothing:

1. `storyboard_get` first, every time: get the current sections, ids and `revision`.
2. If `user_editing` is `true`, the user has unsaved edits open right now. **Ask before changing
   that story.**
3. Send only the delta, with `expected_revision`:
```json
storyboard_edit {"project_id": 41, "expected_revision": "r-19", "ops": [
  {"op": "update_section", "id": "sec_a1", "text": "Octopuses have nine brains — one per arm, plus a central one."},
  {"op": "add_section", "after_id": "sec_a1", "text": "Each arm can taste what it touches."},
  {"op": "move_section", "id": "sec_c3", "before_id": "sec_b2"},
  {"op": "remove_section", "id": "sec_d4"},
  {"op": "detach_media", "id": "sec_b2", "media_index": 0},
  {"op": "update_section", "id": "sec_e5", "mute": true}
]}
```
4. A revision conflict means the story changed under you: `storyboard_get` again and re-apply
   only your intended delta. Never rebuild a story from an older copy.

Other ops: `attach_media` (`media` = a `media_ref` from `media_import`), `update_section` with
`language` (narration language), `set_story_clip` (bind a recorded clip, below).

## Read the style before designing for it

A style is the **brand's style guide**. Any media you choose, generate or describe for a video —
pictures, diagrams, title art, colours, fonts in annotations, even the narration tone — must come
from the style you will render with. Don't invent an aesthetic and hope it fits.

From `style_get` (and its poster frames):
- **Canvas for your media** = the style's media slot: `shot_list` entries with a `frame` (e.g. a
  1155×777 card, 1080×1080, 600×840, a 1750×500 banner, full-bleed 1440×1080). Sections with media
  are placed into these shots. Pick or make media at that aspect, or it gets letterboxed/cropped.
  Most styles **fit** media into the slot (letterbox), some cover-scale it.
- **Palette roles**: which colour is the background, the ink, the accent. The palette is unordered;
  decide from the poster. A placeholder palette (all `#ff0000`) means the colours live only in the
  poster.
- **Typefaces**: `fonts` are PostScript names. Use the real brand font in anything you draw.
- **What the style already draws**: captions (word-by-word? where?), frames, HUD bars, logos,
  texture. Don't duplicate it, and keep your own text out of where captions land.
- **Text capacity**: text shots have `chars` (max characters shown at once). Short sections read
  better.
- **See where media and captions land** before producing a lot of media for a style:
```json
style_probe {"style_id": 12, "sections": ["A test line about the size of a real one."],
             "media_paths": ["/Users/<user>/Pictures/sample.jpg"]}
→ job; then media_frames {"version_id": <returned version_id>, "times": [2.5]}
```
  (`style_probe` renders in a hidden scratch story that cleans itself up.)
- **Generated media must look shot for this style.** If you have an image/video generation tool,
  write one LOOK sentence from the poster (palette as light and colour, texture, mood) plus the
  caption-safe zone ("the bottom quarter is calm and uncluttered") and paste both verbatim into
  every prompt, so every shot shares one world. Generators mostly ignore grading words: prefer
  neutral, well-lit material, check frames with `media_frames`, and confirm the set reads as one
  world before rendering.
- **Voice**: a `voice_sample.wav` in the style folder or a `voice_id` in its metadata means the
  brand has a voice. If your host has a voice tool that can use it, ask the user first.

## Writing the storyboard

- **One section = one beat = one picture.** 1–2 sentences, ≈ 4–12 s spoken. Lead with the hook;
  end on the takeaway. An article becomes 6–15 sections for a 1–2 minute video; don't narrate the
  whole article — retell it.
- **The phrase splitter breaks at every period.** "Dr. Eduardo Cabrera" became the caption card
  "Dr." and then the rest. Write abbreviations out ("Doctor") or drop the period. Longer lines
  split by length, not at commas, so short sentences give cleaner cards. Phrases under ~0.6 s never
  settle on screen.
- **Two levers for pace:**
  - *Split sections* — tight grip: each section binds its words to exactly the media you chose.
  - *Stack media in one section* (several `attach_media`) — media cut within the section's
    duration, but the engine decides the distribution.
  Split where a specific image must land on a specific line; stack where any of them works.
- **Media-only section** = empty text + media (a pause, a picture that speaks for itself).
  CucoStudio derives the section's `origin` from its content; you never set it.
- **Empty section** (no text, no media) = a brand moment in styles that have one (a logo shot);
  many brand styles show their logo on an empty last section.
- **Muted text sections** (`mute: true`) show the text without voice and ignore media length
  (~2 s for a short line).
- **Video media keeps its own audio** in the render, mixed under the narration.

## Narration

- Text sections are **voiced by CucoStudio at render time** with its built-in voices — no
  external TTS needed. Set `language` per section when it isn't the default.
- **Check every render's audio.** Text-section narration has come out silent (−91 dB) while the
  app said everything was fine. `media_probe {"target": video_path, "audio_levels": true}` →
  `likely_silent`, mean volume, silent stretches. A silent or gappy narration: tell the user and
  check `app_status().transcription`; render again.
- **Recorded voice-over** (the user's own, or generated by a voice tool you have): import it as
  the section's clip.
```json
media_import {"project_id": 41, "path": "/Users/<user>/Desktop/vo-03.wav",
              "attach_to_section_id": "sec_c3", "as_story_clip": true}
```
  The section's text is then aligned to the recording (captions). To back several sections with one
  long recording, import it once with `as_story_clip: true` (no section), then
  `{"op": "set_story_clip", "id": …, "clip_id": <clip_id>, "origin": "audio"}` on each section;
  CucoStudio aligns each section's text inside it.
- **One shared clip puts cuts early**: the aligner ends each section 0.1–0.45 s before the voice
  finishes the line, so the next picture cuts in mid-word (bad on name cards). When a cut must
  match the line, give each section its own clip (its line, trimmed of silence, padded ~0.12 s
  before and ~0.4 s after).

## Several styles, several versions

Same story in other styles = one `video_render` per style; each is a version.
`video_get {"project_id": 41}` lists them with status and `video_path`. Compare two versions with
`media_frames` at the same `times` on each.

`video_render {"build_only": true}` builds the After Effects project without the final render
(useful to inspect timing: the built project stays open in AE, and `ae_inspect {"view": "phrases"}`
lists each section's timing and phrases). That version is then finished — render a new one for the
video.

## Explainers: generated animation media

For "how X works" videos with no footage, the visuals can be built: a procedural model built piece
by piece in sync with the narration, or flat diagram "plates", one clip per section.
**Read [references/generated-animation.md](references/generated-animation.md) first** — it has the
design rules (cuts, beats, review loop) and the two engines in `templates/`.

- CucoStudio renders them itself (bundled headless Chromium — no terminal, no Node):
  1. `workspace_open {"name": "moon-explainer", "template": "threejs-explainer"}` (or `"plates-2d"`).
  2. Write the scene with `workspace_file`: `web/theme.json` (from the style), `web/js/beats.js`
     (and `scene.js` for 3D), `script/durations.json` = `{"b01": 9.8, …}` seconds per beat.
  3. Review: `explainer_render {"workspace": "moon-explainer", "stills": [0.2, 0.6, 0.97]}` returns
     the frames as images. Fix and repeat — stills take seconds.
  4. Clips: `explainer_render {"workspace": "moon-explainer", "project_id": 162,
     "attach": {"b01": "<section id>", …}}` → a job (`job_wait`); each clip is imported and attached
     to its section. Then `video_render`.
- Alternatives: animated diagrams built in After Effects (`ae-shape-animation` skill), or stills —
  one diagram/photo per section — when an animated clip isn't worth it.
- **Every section boundary is a cut.** Design each clip's opening to differ clearly from the
  previous clip's ending (shot size ≥ 2 steps, angle ≥ 30°, or a different subject), or the cut
  reads as a jump cut.

## Checkpoints (step-by-step mode)

If the user asked to review as you go ("step by step", "show me before you render", "let me
check"), pause at natural review points:
1. script drafted (`project_id`),
2. media placed (`project_id`, or `section_id` for one section),
3. first render (`version_id`).

```json
app_checkpoint {"message": "First render is ready — does the pacing work?", "version_id": 388}
job_wait {"job_id": "<checkpoint job_id>", "wait_seconds": 45}
→ {"choice": "continue" | "changes" | "stop", "note": "…"}
```
`continue` → go on. `changes` → apply the note, then checkpoint again. `stop` → stop and summarize
where things are. Keep calling `job_wait` while the user is reviewing. Outside step-by-step mode,
just `app_show` the result at the end.

## Gotchas

- **A FAILED version** whose error mentions the After Effects extension disconnecting: AE may
  have crashed or been quit. `app_status`, ask the user to reopen AE if needed, then render again
  (a new version).
- **Heavy styles render slowly.** A long story in a procedural style can take well over 10
  minutes. Keep polling; don't cancel a render because it's slow.
- **Sections are cast to shots by the engine**: the caster picks a shot per section by media
  aspect and phrase length, so the same section can land in a different shot in another version.
- **Silent narration, cut-early clips, abbreviation cards**: see Narration and Writing above.
