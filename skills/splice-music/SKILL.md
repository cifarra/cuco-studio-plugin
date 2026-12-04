---
name: splice-music
description: Score short edits (CucoStudio versions or video files) with per-clip music beds made only from a Splice sample pack on the user's Mac — decode the pack's filenames for BPM/key/instrument, group construction kits, pick an energy band per clip, phase-align the drum drop to a real edit cut, and build the looped arrangement (bass/piano/sax/drums) in After Effects through CucoStudio's tools, rendered to a WAV plus a preview video. Downstream partner of shot-edits. Triggers — "score these clips", "make music from this splice pack", "create soundtracks for the edits", "add music beds to the micro-clips", "another take on the music", "this one's too fast/aggressive/sparse".
metadata:
  requires: [ae]
  optional_tools: [music_beds]
---

# Splice pack → per-clip music beds

Score a set of short edits using **only what a Splice pack's filenames + folder structure
encode**. No DAW. The pack is self-describing; you read it and arrange.

> **How it renders today.** CucoStudio's native bed renderer (`music_beds`) is **not available
> yet** in this build — don't promise it. Until then you build each bed in **After Effects**
> (audio layers, loops by time remap, gains as Audio Levels) with `ae_run_jsx` and render it with
> the render queue into a workspace folder. You can always deliver the **plan** (kit, band, phase,
> arc per clip) even when AE isn't available.

## Why this works (the core insight)

Splice "Signature" packs name every file `SIG_<X>_<BPM>_<role>_<song>_<key>[_alt]` and group
melodic stems by construction kit in folders. That encodes everything needed to make coherent
music:

- **BPM** = the number → bar length = `4*60/bpm`. Every loop is a clean integer number of 4/4
  bars, so you can loop/cut **bar-accurately** with no drift.
- **Key** = `C#maj`, `Ebmin` … → harmonic compatibility.
- **Role** = `upright_bass`, `upright_piano`, `sax_lead_ambient`, `drum_kit`, plus pre-mixed
  `music_loop` / `songstarter` beds.
- **Song name** (`lilfelony`, `midnightinbrooklyn` …) = the construction-kit id. Files sharing it
  are stems recorded to play together (same BPM + key).

So a "kit" = bass + piano + sax + a matching drum loop, all phase- and key-locked.

## Inputs

1. **A Splice pack folder** (Splice's default library is `~/Splice/sounds/packs/<Pack>`; ask the
   user which pack). One pack per brand keeps a series coherent.
2. **The clips to score**, for each: total duration, the hard-cut times, a location per shot
   (studio vs street), and whether it ends on a logo.
   - CucoStudio versions: `video_get` → `video_path` and duration. Cut times = section starts:
     right after a render, the render project is still open in AE and
     `ae_inspect {"view": "phrases"}` lists each section's timing; the trailing empty (logo) section
     is the outro. Locations come from the shot descriptions (see `shot-edits`).
   - JSON sidecars from an AE export (`{duration, fps, shots: [{start, end, duration, clips,
     clip_descriptions: [{scene, events}]}]}`), if the user has them and your host can read files:
     each shot's `start` is a cut; a shot whose `clips` mention `logo` is the outro.

## Scan the pack

`media_probe` reads one folder level, and packs nest (`Melodic_Loops/<kit>/`, `Drum_Loops/`). List
the tree from After Effects instead:
```javascript
(function () {
  var out = [];
  function walk(f, depth) { var items = f.getFiles(); for (var i = 0; i < items.length; i++) {
      var it = items[i]; if (it instanceof Folder) { if (depth < 4) walk(it, depth + 1); }
      else if (/\.wav$/i.test(it.name)) out.push(decodeURI(it.fsName)); } }
  walk(new Folder(CUCO.args.pack), 0);
  return out.join("\n");
})();
```
(`ae_run_jsx` with `"args": {"pack": "<pack folder>"}`.) Then decode:
- **Kits** = each subfolder of a `Melodic_Loops` folder (no `Melodic_Loops`? any folder holding a
  `*bass*` loop). Kit BPM = the first 2–3 digit number (40–300) in the folder name (or its files);
  key = `[A-G][#b]?(maj|min)`; song token = the name minus the `…<bpm>_` prefix and the key.
- **Roles** by filename: `bass` → bass; `piano`/`rhodes` → piano; `sax` → sax; `drum`/`hats`/`perc`
  → drums; `songstarter`; `music_loop`/`fullmix` → full mix; `lead`/`keys`/`synth`/`guitar`/
  `organ`/`flute`/`trumpet`/`horn`/`pad` → lead (stands in for sax). Prefer the non-`_alt` take. A
  kit needs a BPM and a bass.
- **Drums**: from `Drum_Loops`/`Drums`, the loop with the same BPM and the song token's first word.
- **Band** by BPM: `slow` < 100, `mid` 100–145, `fast` > 145.

Show the user the kit table (name · BPM · key · stems) on a new pack before arranging. Probe a few
stems with `media_probe {"target": "<stem.wav>"}` to confirm they are whole bars long.

## How it arranges

1. **Read each clip** — duration, cut times, per-shot location, logo outro.
2. **Pick the energy band**: `fast` if the clip is tagged tight (`·tight` in its name) or the
   average shot is < 1.6 s; `mid` if the location changes studio↔street (the drop goes on that
   transition); `slow` if the average shot is > 3 s or there is ≤ 1 cut; else `mid`. No kit in that
   band → nearest band that has one.
3. **Pick a kit** in that band (rotate across clips for variety, or pinned by an override).
4. **Phase-align**: anchor = the studio↔street transition, else the first cut, else 30% in.
   Start `S = (−anchor) mod bar` seconds into the loop, so a **downbeat lands on the anchor cut** —
   the drop hits the picture. Loop the stem from there with no time-stretch (pitch untouched).
5. **Arc per band** (gains are linear; fade = (start, duration)):
   - `slow` → bass 1.00, piano 0.85, ambient sax 0.72 fading in over 1.2 s from half a bar, **no
     drums**. (Drop piano via override for a noir bass+sax bed.)
   - `mid` → bass 1.00 + piano 0.90 open; drums 0.85 in on the anchor cut (0.15 s fade); sax 0.72
     in two bars after the anchor (0.6 s fade); resolve on the logo.
   - `fast` → bass 1.00, piano 0.85, drums 0.92 early (by the first bar), sax 0.80 accents from one
     bar after the anchor.
   - Outro: every stem fades out from `max(logo start − 0.05, 60% of the clip)` to the end; sax
     leaves ~1 s before the logo. A final 0.6 s master fade.
6. **Master**: sum the stems (no auto-normalize), keep peaks under −1 dB, a loud but not crushed
   bed (the original engine normalized to −14 LUFS integrated).

## Build it in After Effects

Per clip, in a workspace (`workspace_open {"name": "<series>-music"}` → `path`):
- A comp at the clip's size/fps/duration. Import each stem
  (`app.project.importFile(new ImportOptions(new File(stem)))`), add it as a layer, enable time
  remap, extend `outPoint` to the comp's end, and loop it phase-aligned with a Time Remap
  expression: `var S = 1.234, len = 8.0; (time + S) % len;` (`len` = the stem's duration, a whole
  number of bars).
- Gains and fades on `ADBE Audio Group` › `ADBE Audio Levels` (dB = `20·log10(gain)`; keyframe from
  −96 dB to the level over the fade).
- Nest the stems comp in a `MUSIC` comp for the master fade, render it with the render queue to
  `<clip> — MUSIC` using an audio output-module template (list `om.templates`; pick the AIFF/WAV
  one) into the workspace.
- **Preview**: a comp with the clip's video (import its `video_path`) + the `MUSIC` comp, rendered
  with an H.264 template to `<clip> — PREVIEW.mp4`. (This re-encodes the video; the original
  engine stream-copied it. The CucoStudio version itself is untouched.)
- Check the result: `media_probe {"target": "<…MUSIC file>", "audio_levels": true}` (max volume
  ≤ −1 dB, no silent holes) and `media_frames` on the preview; listen-worthy notes go to the user.

Keep every decision in `music_plan.json` in the workspace (clip → band, kit, bpm, key, anchor, S,
cuts, overrides), so re-runs are repeatable and the user can ask for "the kit from clip X".
Deliver the file paths (`workspace_file {"action": "list"}`); the tools can't yet attach a music bed
to a CucoStudio version.

## Iterating on taste (this is most of the real work)

The auto-pick is a starting point. Per-clip taste lives in overrides (keep them in the plan):

| key | meaning |
|-----|---------|
| `band` | force `slow`/`mid`/`fast` (changes the arc) |
| `kit`  | pin a kit by `name` or `name@bpm` (e.g. `fruitcake@94`) |
| `drums_gain` | 0–1; drop to ~0.4 for a soft brushed pulse, raise to ~0.9 for drive |
| `drums_mode` | `cut` (drop on the cut) or `early` (groove from the first downbeat — better for short clips) |
| `drums` | `false` to remove drums entirely |
| `piano` / `piano_gain` | `false` drops the comping (kills any "carnival" bounce); or set a low gain |
| `sax` | `true` / `false` / `"early"` |

A/B takes: render an alternative kit with a suffix (`<clip> — take2 (Gmin)`) instead of
overwriting a keeper; drop the rejected take's files and plan entry.

### Reading the user's feedback → which knob
- "too fast" → pin a lower-BPM kit (`kit`), or move drums to `early`/off.
- "too aggressive / busy" → lower `drums_gain`, or `drums:false`.
- "sounds like a carnival / too jaunty" → `piano:false` (the comping is the culprit).
- "too empty / sparse" → bump band to `mid`, or add piano/drums back low.
- "moodier" → a **minor-key** kit (check the kit table for `min` keys); sax forward.
- "more like <clip X>" → copy clip X's kit + band from the plan.

## Gotchas / lessons baked in
- Loops are whole bars: never time-stretch to fit a clip — trim and fade instead.
- Clips with **no rendered video** still get a MUSIC file (no preview) — render the video, then
  build its preview.
- Ignore macOS `._`-prefixed sidecar files (resource forks) when scanning; don't deliver them.

## Downstream: the final mix (not this step's job)
This makes the **music** layer only. The deliverable usually also wants the clip's **camera
scratch** kept low under the music, plus **location ambience** (city / studio) crossfaded at the
scene changes (the studio↔street transition times are in the plan). Build that as a later pass —
ambience bed + ducked scratch + the MUSIC bed — once the ambience files are in hand, and keep
music-only previews for approval.
