---
name: shot-edits
description: Assemble short micro social edits (2–5 shots each) from a folder of filmed shots/clips with CucoStudio, through its tools — survey the archive (media_probe, media_frames), pair shots into sequences by narrative/eyeline/juxtaposition logic, optionally cut subclips in After Effects, and render each edit in a chosen style as its own story. Works from per-shot text descriptions (flat or enriched VLM scene/events JSON) when they exist, or from looking at the shots. Triggers — "edit micro clips from these shots", "cut socials from the footage", "pair these shots", "make edits from the enriched descriptions", "make reels from this shoot".
metadata:
  requires: [ae]
---

# Shot archive → micro edits

Turn an archive of filmed shots into short, punchy social edits rendered by CucoStudio. Every
step is a tool call; the user never needs a terminal.

## The shape of the work

You are given:
- **Original shots** — a folder of camera files (`.mov`/`.mp4`, often large ProRes) on the Mac or
  an external drive. Ask for the folder's path if you don't have it.
- **Proxies + descriptions** (often) — a sibling `mp4/` folder with a small proxy per shot and
  text files per shot:
  - `<name>.txt` — flat VLM result: `{"scene": "...", "events": [{start,end,description}], ...}`
  - `<name>_enriched.txt` — the same, enriched (named subjects, richer wording). **Plan from the
    enriched files.**
- **CucoStudio** — the render engine (see the `cuco-studio` skill for stories, styles, versions).

You produce: one story per edit, each a sequence of shots, rendered in a chosen style.

## Workflow

1. **Survey the archive.**
   - Facts: `media_probe {"target": "/Volumes/Shoot/SHOTS"}` → every file's kind, duration,
     resolution, fps, audio. (It reads one folder level; probe `mp4/` separately.)
   - Meaning: read the description files with your host's file access, or ask the user to attach
     them. No descriptions? Look at the shots yourself — `media_frames {"target": "<proxy>",
     "count": 4, "sheet": true}` per shot — and write a one-line scene + rough event beats.
   - Build a compact catalog (code = last token of the name, e.g. `A012_04020346_C246` → `C246`;
     duration; one-line scene) and name the **recurring threads** — subjects, locations, motifs,
     prop/brand cues.

2. **Plan the edits — this is the real skill.** Pair/sequence shots by *meaning*, not visual
   similarity:
   - **Cause & effect / eyeline**: someone acts → the result; a shooter raises a camera → cut to
     their subject (often a reverse angle / POV).
   - **Juxtaposition**: young↔old, studio↔street, stillness↔motion, one↔crowd, prep↔performance,
     detail↔wide.
   - **Escalation**: a count or energy that grows across shots (5→10→12 people; pose→motion;
     surface→surface).
   - 2 shots to start; go 3–5 for richer cuts. Vary rhythm — mix short beats with a longer hold.
   - **Confirm direction with the user before mass-rendering**: show the plan as a table (edit name
     · shot codes · the logic). Keep the plan in a workspace (`workspace_open {"name": "<shoot>-edits"}`,
     `workspace_file` → `edits.json`, shape in `reference/example_spec.json`).

3. **Pick windows (when shaving).** For each shot choose the single punchiest ~1–2.5 s beat from
   its `events`. Motion shots can go snappier (~1.2 s); portraits/dance can breathe. Skip this step
   to use whole clips.

4. **Assemble + render** each edit (below).

5. **Review & iterate.** Look at each render, get feedback, nudge individual in-points (just a
   number per shot) or swap shots. Keep earlier versions for A/B — every render is a new version,
   never overwrite to compare.

## CucoStudio recipe (per edit)

- **One shot per section, empty text.** A section with no text and a video plays the clip at its
  own length. CucoStudio derives the section's origin from its content.
- Many brand styles place a **logo on an empty trailing section** — so end with one empty section
  (no text, no media) for the logo to pop.

```json
style_list     {"query": "clean"}                                   // pick the style by name
project_create {"name": "PK — Through the Lens", "default_style_id": 5, "sections": ["", "", "", "", ""]}
// → 5 section ids: 4 shots + the trailing empty one
media_import   {"project_id": 210, "path": "/Volumes/Shoot/SHOTS/A012_04020346_C246.mov", "attach_to_section_id": "<id 1>"}
media_import   {"project_id": 210, "path": "/Volumes/Shoot/SHOTS/A012_04020155_C166.mov", "attach_to_section_id": "<id 2>"}
…
storyboard_get {"project_id": 210}                                  // one clip per section, last one empty
video_render   {"project_id": 210, "style_id": 5}                   // → job_wait until done
media_frames   {"version_id": <id>, "count": 12, "sheet": true}
```
Several edits: start each render, then `job_wait` them in turn (CucoStudio renders one at a time).
Check the first render before queuing the rest — the first one tells you whether the style
handles media-only sections the way you expect. `app_show {"version_id": …}` the good ones.

## Trimming (until the app has per-section in/out points)

The storyboard has **no per-section in/out points yet**, and there is no trim tool. Options:
- **Use whole clips** — pick shots whose whole length works, or proxies that are already short.
- **Cut subclips in After Effects** (when exact windows matter): one comp per subclip at the
  source's size and fps, duration = `dur`, the source layer at `startTime = -in`; render each with
  the render queue into a workspace folder (`workspace_open` returns its `path`; pick an H.264 or
  ProRes output-module template from `om.templates`), then `media_import {"path": …}`. Name each
  subclip `<name>_t<in>_<dur>.mov` and reuse it on later runs (same in/dur → same file → no
  re-render). This re-encodes (the old ffmpeg path was a lossless stream copy for all-intra codecs
  like ProRes); keep the originals untouched.
- Choose the window from the shot's enriched `events`. When the app gains in/out points, set them
  natively — the plan (which shots, which windows) carries over unchanged.

## Checkpoints

If the user asked to go step by step: confirm the plan table in chat, then after the first edit
renders, `app_checkpoint {"message": "First edit is ready — keep this pacing for the rest?",
"version_id": …}` and `job_wait` its answer (continue / changes + note / stop) before rendering the
others.

## Gotchas (learned the hard way)

- `media_import` copies the file into the story. Big ProRes originals cost disk space and time
  (2 GB per file max): prefer proxies or AE-cut subclips when the edit doesn't need the originals.
- External drives must be mounted; a path that doesn't exist fails with `MEDIA_NOT_FOUND`.
- Section origin is derived for you (`text`/`audio`/`video`/`empty` are the only valid values in
  the data; there is no `"media"` origin).
