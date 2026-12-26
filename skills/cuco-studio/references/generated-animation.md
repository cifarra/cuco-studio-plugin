# Generated animation media (code-drawn explainers → CucoStudio)

**Always start from the style (section 0): it is the brand's style guide.** When no footage
exists for a subject — how a house is framed, how an engine works, how a bridge carries load —
build the visuals: a procedural 3D model or flat diagram plates, animated to the narration and
annotated like a textbook plate, then assembled and voiced in CucoStudio. First production: "How a
House Is Framed" (37 beats, 6:40).

> **How these clips get rendered.** CucoStudio renders both engines itself with
> `explainer_render` (bundled headless Chromium; no terminal, no Node/Playwright):
> `workspace_open {"name": …, "template": "threejs-explainer" | "plates-2d"}` seeds a workspace with
> the template's `web/` + `script/`; edit it with `workspace_file`; `explainer_render` with
> `"stills": [0.2, 0.6, 0.97]` returns review frames as images; without `stills` (plus `project_id`
> and `"attach": {"b01": "<section id>"}`) it renders every beat to a clip, imports it and attaches
> it to its section (a job: poll `job_wait`). Page contract: `window.READY = true` once loaded and
> `window.renderAt(t, mime, quality)` → data URL. Alternatives: build the diagram in After Effects
> (`ae-shape-animation` skill) or use stills.

Two engines, same pipeline (style → beats → review → render → attach). Pick per video:

| template | draws | pick it for | you write |
|---|---|---|---|
| `templates/threejs-explainer/` | a procedural 3D model, camera moves, labels | physical things: how something is built, assembled, moves | `scene.js` + `beats.js` |
| `templates/plates-2d/` | flat 2D "plates": multiply inks, line pass, type, diagrams | concepts, systems, data, processes, anything abstract | `beats.js` only |

The three.js template is the house-framing engine, generalized (example scene: a workbench).
The plates template is the EmbeddingGemma 2 engine (32 beats, 6:02), generalized (example: 3 beats
on how a section works). Both read their colours, typefaces and canvas size from `web/theme.json`,
so **the same beats re-skin to whichever style you apply.** Sections 3–4 below are
three.js-specific; the plates engine is covered in 4b.

## The pipeline

```
style   →  style_get <STYLE> (+ style_probe) → write web/theme.json; LOOK at the poster frames
shots   →  shot list with opening/closing shot per section; every cut changes size, angle or subject (2b)
script  →  beats.json (1 beat = 1 storyboard section = 1 clip) → project_create with the beat texts
timing  →  how long each beat is spoken (section 2) → script/durations.json
model   →  web/js/scene.js        (real units, every piece = a part in a named stage)
motion  →  web/js/beats.js        (per beat: what builds, camera, labels, dims, highlights)
review  →  stills + contact sheets → look, fix, repeat
render  →  one clip per beat
cuco    →  media_import each clip onto its section → video_render → job_wait
        →  media_probe(audio_levels) + media_frames on the result
```

Order matters: **timing first, then render**. Clip length = that beat's narration duration
(+0.9 s tail for the style's transition). Re-timing = re-render (cheap; beats are normalized 0..1
so animations stretch to the new duration automatically).

## 0. Read the style first — it is the brand's design system

Pick the style *before* designing (ask the user if they didn't say), then derive the look from it:

```json
style_get   {"style_id": 54}                       // palette, fonts, shot_list, poster frames (look at them)
style_probe {"style_id": 54, "sections": ["A test line about the size of a real one."],
             "media_paths": ["<any test image or clip>"]}   // → media_frames on the version: where media + captions land
```

Write `web/theme.json` from it: canvas = the media slot's aspect (the `shot_list` entry with a
`frame`), the palette, the brand fonts. Then assign the **roles** by looking at the poster frames
and the probe frame:

| key | decide from the style |
|---|---|
| `bg`, `paper`, `ink`, `muted` | background, label box, lines/text, secondary text |
| `accent`, `accent2` | highlight/arrows/dims, second emphasis color |
| `display_font`, `mono_font`, `label_weight`, `title_weight` | brand typefaces (single-weight fonts: 400; variable font files: add `"weight": "200 700"` to that entry in `fonts` so bold is real) |
| `fx` | effect colors your scene reads from `THEME.fx` (arc glow, sparks, gas, puddle...), `additive` blending on dark bgs only |
| `kinds` | material tints, e.g. `{"concrete": {"color": "#27313a"}, "wood": {"color": "#8fa6b8"}}`; the tint multiplies the warm textures, so a full re-skin (pure blueprint, neon) needs neutral textures in `textures.js` |
| `sky_light`, `ground_light`, `ambient`, `outline` | lighting mood; outline strength (glowing line-art styles want ~0.9) |
| `bg_glow` | `{color, x, y, r}` soft radial glow over `bg`, for posters with a gradient/vignette background |
| `highlight`, `edge_color` | 3D highlight tint and outline color when they shouldn't equal accent/ink (e.g. off-white ink on a light style → indigo highlight) |
| `label_tracking` | letter-spacing in px for label text (tracked caps styles) |
| `label_style` | `box` (default: tag with border) or `underline` (text + thin underline + halo, for styles whose typographic mark is an underline) |
| `label_size`, `sub_size` | label/sub px (defaults 32/21). Raise them when the style shows media scaled down (a 1440×700 panel ≈ 65% → 46/30) |
| `chapter_tag` | `false` when the style already draws HUD/corner text there |
| `width`, `height` | the media slot's size; per-beat overrides in `script/sizes.json` |

Examples: **Inefable** is a periwinkle gradient with off-white, widely tracked caps, and
white lowercase captions over the bottom quarter of a full-bleed 4:3 slot. So: `bg_glow`, off-white
ink/labels on a darker periwinkle `paper`, indigo `highlight` (a darker shade of the palette hue),
flat clay-like materials in palette tones, no chapter tag, labels kept above y≈800. The subject's
one hot element (the welding arc) stays blue-white so it belongs to the palette. **Cuco** is a
slightly rotated 1155×777 card on cream paper with word-by-word coral captions *below* it, so
render 3:2 (1620×1080) and use a cream background, coral accent, green secondary and Red Hat
Display. **Terminal Type** is near-black with pale-blue VCR mono text and terminal status bars top
and bottom, so use a dark background, blue ink/accent, VCR labels, strong line outlines, no chapter
tag, and a 4:3 canvas. Same scene code, different brands.

If a style offers several slot shapes (e.g. square + full-bleed), the caster decides which section
lands where. Render a `build_only` version of the story first, then read the built project with
`ae_inspect {"view": "phrases"}` (section timing) and `ae_inspect {"view": "frames", …}` to see which
slot each section got, and size each clip to its slot (`script/sizes.json`).

## 1. Script as beats

Write the lesson as 25–40 beats of 1–3 sentences (≈7–15 s spoken). Each beat should have ONE
visual idea you can build or point at. Teach the *why* next to the *what* ("sill is
pressure-treated because concrete wicks moisture"). Split beats rather than stacking media:
the clip must land exactly on its words. The beats' texts are the story's sections
(`project_create {"sections": [...]}`).

## 2. Timing and voice

CucoStudio voices text sections at render time with its built-in voices. Clips must be as long as
their beat is spoken, so measure before rendering clips:
- **Built-in voice:** render the story once with placeholder stills or no media
  (`video_render`, or `build_only: true`), read each section's timing with
  `ae_inspect {"view": "phrases"}` on the built project (or `media_probe` the result for its total
  length), and write those durations into `script/durations.json`.
- **A recorded or generated voice-over** (the user's recording, or a voice tool you have): import
  each beat's audio as that section's clip (`media_import` with `as_story_clip: true`), and take the
  durations from `media_probe` of each audio file. One shared narration track also works (import once,
  `set_story_clip` on every section): CucoStudio force-aligns each section's text inside it, and
  section timing lands within ~1 s of the measured durations.
- Always check the final render's audio: `media_probe {"target": video_path, "audio_levels": true}`
  — text-section narration has come out silent while the app reported success.
- Brand voice: a `voice_sample.wav` in the style folder or a `voice_id` in its metadata is the brand
  voice. Use it only through a voice tool you have, and ask the user before cloning a voice.

## 2b. Cuts between sections — design for visual separation (no jump cuts)

**Every section boundary is a cut.** CucoStudio plays one clip per section and cuts (or runs the
style's transition) between them; clips are separate media, so there is no such thing as a camera
move that "continues" across a section boundary. The editing rule that matters is the jump cut:

> A **jump cut** happens when the last frames of shot A and the first frames of shot B show
> *nearly the same picture*: same subject, similar size and angle, slightly shifted. The small
> difference reads as a glitch and is jarring.

So when designing the media for each section, make every cut a **clear change of picture**:

| across the cut, change at least one of | rule of thumb |
|---|---|
| **shot size** | ≥ 2 steps: wide → close-up, close-up → wide, medium → extreme close (framed width ratio ≥ 2) |
| **angle** | ≥ 30° around the subject (the 30° rule); ideally also a height change |
| **subject / scene** | a different object or place: machine → gas bottle, main scene → macro specimen, 3D → a 2D diagram |

and avoid:
- ending A with a slow push-in and opening B slightly closer on the same thing (the classic jump);
- starting B from A's final camera (this is what `[0, 'prev']` does — it *creates* jump cuts at
  section boundaries; it's only for multi-part shots you render as one clip);
- two consecutive sections that are both medium shots of the same object from similar angles.

Plan the shot list before writing beats: for each section note its **opening** and **closing**
shot (size, angle, subject) and read the chain `A.close → B.open` for every seam. Alternate sizes
(wide / close / macro / wide...), swing angles, and alternate subjects. Inside a section the camera
can move freely (push-ins, orbits, cranes), as long as the *next* section opens clearly different
from where this one closes. Keep **logical** continuity across cuts (a part that exists stays
built, the arc doesn't flicker on/off without reason, the gun is where it was) — but the
*picture* must change.

After the CucoStudio render, verify the real cuts: take the section start times (from
`ae_inspect {"view": "phrases"}` on the built project) and look at frames just before and after each
one with `media_frames {"version_id": …, "times": [t-0.15, t+0.35, …]}`. Each pair must be two
clearly different pictures. Some styles *reveal* the next clip with a wipe or slide, so a clip's
first ~0.3 s is partly hidden: open on a picture that reads instantly, not on a detail.

The welding v2 (Ink Bleed) is the cautionary example: it chained 14 sections camera-to-camera and
matched 8 more, so almost every cut was a jump cut.

## 3. Model (scene.js)

- **Real units** (feet/inches) and real dimensions. Accuracy is the content: 2×10 = 1½×9¼,
  16 in on-center layout, 8/12 pitch. Viewers learn from proportions.
- Every piece is a *part* in a *stage* (`K.box('joists', key, ...)`). Stages are the
  vocabulary of the lesson; `order` lists the cumulative ones so beats say `upto: 'subfloor'`.
- `key` orders parts inside a stage (e.g. x position → joists drop in left to right).
  Equal keys animate together (a truss's 7 members, a bolt + its nut).
- Scale: return `drop` (how far parts fall in), `shadow` (shadow box half-size) and `sunOffset` from
  `build()` when the subject isn't house-sized (machine-sized: `drop: 0.6, shadow: 6, sunOffset: [-6, 12, 8]`).
- **Make the scene restylable.** Declare materials with `K.defineKinds({...})` (never assign `K.KIND`
  directly) so `theme.json` → `kinds` can recolor them per style, and read effect colors (glows,
  sparks, particles, emissives, additive vs normal blending) from `THEME.fx` via
  `build(scene, K, THEME)`. Additive glows vanish on light paper backgrounds: set `fx.additive: false`
  there. Then a new style = new `theme.json` only; the scene code stays the same.
- Custom kinds: flat "clay" materials (`{color, rough, metal, edge}`),
  and build custom geometry (tubes, lathes, half-cylinder cutaways) with a small helper that calls
  `K.finishMesh` so it joins the stage system. Effects (glow sprites, point lights, particles) live
  outside stages in `refs`: turn them off in `reset(refs)`, drive them from hooks.
- Build assemblies that move (a wall that tilts up, a roof that splays) inside a
  `THREE.Group` with its pivot at the group origin; store the group in `refs` and reset it in
  `build().reset(refs)`.
- Cutaways teach: a soil diorama with the front face cut open showed footing, frost line,
  and the foundation all at once.
- **Specimens** for details the full model can't show clearly. Build them far away from the
  main model (x = 120, 200, 300…) on the same paper floor: a lumber pile, nominal-vs-actual
  cross-sections, a 2×4 vs 2×6 wall section, a rafter sitting on a plate. A beat just points
  the camera there (a hard cut = two camera keys 0.0001 apart).
- Profiles with cuts (rafters with a bird's mouth, stringers) → `K.profile(...)`: a 2D outline
  extruded, exact and cheap.

## 4. Motion + annotation (beats.js)

See the header of the template's `beats.js` for the full schema. Patterns that worked:

- **Build what's being said:** `build: {rafters: [0.2, 0.62]}` over the words about rafters.
- **Show forces with motion,** not just arrows: walls splaying outward (group tilt + roof scale)
  until the ceiling joists appear and pull them back in taught rafter ties better than any label.
- **Ghost** (`ghost: {wsheath: 0.18}`) to see through sheathing for a load path, or to swap
  alternatives (rafters fade → trusses drop in → swap back).
- **Highlight** in the accent what the sentence names (`hl`), sparingly. Never highlight big
  concrete masses: the frame turns into a red slab.
- **Labels:** leader line + paper tag, title + mono sub-line ("PRESSURE-TREATED / resists rot
  & insects"). 32 px on a 1620 canvas reads fine after the style shrinks the card.
  Place them with `dx/dy` pointing toward empty space, never off-canvas.
- **Dimension lines** (`dims`) for the numbers the narration says (16 in o.c., 48 in frost, 8 ft).
- `draw(g, ctx)` for arrows (load flow, heave, thrust), dashed lines (frost line, rough
  opening), little 2D insets (racking diagram). Project 3D points with `ctx.project(V(...))`.
- One chapter tag top-left (`chapter: ['05', 'FLOOR']`) keeps a long lesson navigable.

## 4b. 2D plates (templates/plates-2d)

Flat print plates, frame-deterministic on canvas. Each frame composites: paper → **color pass**
(fills multiply over each other like overprinted inks; edges wobbled, specks punched) → **line pass**
(crisp ink strokes + type, slightly misregistered against the fills) → paper grain. The look is an
overprint-print language (translucent multiply inks, misregistered line passes, paper grain);
`theme.json` dials it from rough print to clean vector.

**Theme roles** (`web/theme.json`: size, palette and fonts from the style, then you assign roles
after looking at the poster frames): `paper` (stock / background), `ink` (lines + type), `gold`
(highlight blocks under key words), `accent`, `tint` (light fill), `accent2` (deep fill), `muted`;
`kinds` = per-modality inks; `print` = `{wobble, grain, speck, mis}`: wobble 9 / grain 0.16 /
speck 0.9 / mis 1 is the Cuco print; 0 / 0.04 / 0 / 0.5 reads as a clean Swiss style.
Multiply inks need **light paper**: on a dark style they vanish. Use the three.js engine there.

**A beat** is `{scene, chapter?, draw(K, c)}` in `web/js/beats.js` (split into `beats1.js`… for long
videos). `draw` runs every frame; derive everything from `c.T` (seconds since this beat's narration
starts; negative during the section's intro hold, where entrances can already play):
- `K` = the print kit (`print.js`): color pass `rect / disc / poly / band / union`; line pass
  `box / ring / path / line / arrow(pts, f) / dashed / dots / dim(a, b, '4.2 s') / text / type`;
  `focal`, `cross`, modality glyphs `glyph('image', x, y, s)`, chapter `tag`. `fx.js` adds envelopes
  `A(T, t0)` / `F(T, t0, t1)` / `pop`, waveforms, film strips, braces, vector cells, a 3D point
  space (`proj3`, `cube`, `axes3`, `cloud`), line icons, chips. Add per-video helpers there.
- **Key every entrance to its word:** `c.at('rafters')` = when that word is spoken (`c.at(w, n)` for
  the nth occurrence, `c.at(w, 0, true)` for its end). Times come from `script/words.json` (word
  timings of each beat's audio). Before word timings exist, `c.at` spreads the beat's text evenly
  over its duration, so drafts work.
- **Lay out against `c.W` / `c.H`**, never fixed x positions: the canvas takes the style's media-slot
  aspect (1620×1080 for Cuco, 1440×1080 for others…), and a hardcoded right edge gets clipped.
- Keep the composition still between entrances; one idea per plate; `hl` a short phrase, not a line.
- `scene: 'name'` tells the seam checker which plates share a subject (2D plates have no camera).

**Section timing.** Each section in the final video has an intro hold before its narration starts
and a real length. Read both from the built project (`ae_inspect {"view": "phrases"}`) and write
`script/timing.json` (`off` = intro hold, `len` = real length per beat). The renderer then holds frame
0 for `off` and renders `len + 0.9 s`, so every entrance lands on its word in the final video.
Re-render into a new clip set and re-attach.

## 5. Review loop — the step that makes it good

Look at stills before rendering video: 3 per beat (at 20%, 60% and 97% of the beat) on contact
sheets of ~3 beats each, and the last frame of each beat next to the first frame of the next (the
seams, section 2b). Typical first-pass problems (all hit on the house build):
- **Camera too tight.** Frames felt cramped and cropped the subject. Fix globally per beat with
  `k: 1.2–1.45` (dolly along the view ray) instead of re-typing positions.
- **Similar materials merge.** OSB sheathing on an OSB deck vanished. Give adjacent materials
  different textures/values (plywood deck vs OSB wall). Tone down busy textures.
- **Labels cut off / colliding** with the chapter tag. Flip `dx`, move anchors inward.
- **Detail unreadable in context.** A bird's-mouth cut seen on the house was mush. A specimen
  in pure profile (long lens: fov ~4–7°, camera ~40 ft away, looking *away* from the main
  model so it isn't in the background) read like a textbook section.
- **Metals render black:** MeshStandard with metalness > 0.3 and no env map. Keep ≤ 0.25.
- **Stretched layers when scaling a group** (a "dig" squashed grass onto the pit floor). Hide
  those parts with `ud.forceHide` in the hook.
Iterate on stills (seconds) and only render video once the sheets are right.

## 6. Attach + render in CucoStudio

For each beat's clip (a file on this Mac):
```json
media_import {"project_id": 41, "path": "<abs path>/clips/b07.mp4", "attach_to_section_id": "<section 7 id>"}
```
(or `"data_base64"` + `"filename"` for small clips your host holds in memory). Then
`storyboard_get` once to confirm one clip per section, and render:
```json
video_render {"project_id": 41, "style_id": 65}   → job_wait until done
media_probe  {"target": "<video_path>", "audio_levels": true}
media_frames {"version_id": <id>, "count": 16, "sheet": true}
```
A render of a 6–8 min story takes >10 min: keep polling `job_wait`. Then spot-check the contact
sheet and the cuts (2b), and `app_show` it.

## Rendering the templates

`explainer_render` is the renderer: per beat it opens `web/index.html?beat=…&dur=…&w=…&h=…`, waits
for `window.READY`, pulls every frame with `window.renderAt(t)` (24 fps, +0.9 s tail for the
style's transition) and encodes an H.264 clip. Review with `stills` first (seconds), render clips
only once the stills are right. Seam check without tooling: render stills at `[0.97]` for beat A and
`[0.0]` for beat B and compare — same subject, size and angle across a cut = jump cut (fix it: change
shot size ≥ 2 steps, angle ≥ 30°, or subject). The templates' `index.html` loads two default fonts
from Google Fonts; prefer the style's brand fonts as local files listed in `web/theme.json`
"fonts", so renders match the style.

## Engine notes

- **Transparency toggles need a shader recompile.** three.js bakes `OPAQUE` into the program, so a
  material that becomes transparent after its first frame stays visually opaque unless
  `material.needsUpdate = true`. The engine does this; if you write custom material code, do it too.
  (Symptom: constant `ghost` values work, animated ghosts don't.)
- Debugging: after `window.renderAt(t)`, `window.__ctx.state` holds each stage's `{p, g, h}` and
  `window.__ctx.stages` the parts/materials. Inspect from the browser instead of guessing.
- `render(t)` is a pure function of (beat, t): state is rebuilt every frame, so frames can
  render in any order and in parallel workers. Keep hooks pure too (derive everything from
  `ctx.t` / `ctx.T`, no accumulated state).
- Renders at pixelRatio 2 and downsamples for clean anti-aliasing; `--use-angle=metal` gives the
  real GPU in headless Chromium on macOS.
- The overlay is a 2D canvas composited over WebGL per frame.
