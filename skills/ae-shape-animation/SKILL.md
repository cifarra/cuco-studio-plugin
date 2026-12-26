---
name: ae-shape-animation
description: Build shape-based (vector) animations directly in the user's running Adobe After Effects via ExtendScript, through CucoStudio's tools (ae_run_jsx to build, ae_inspect frames to look) — flat illustrated characters/objects, animated logos and marks, mascots, animated diagrams and ornaments made of ellipses/paths/fills with flapping/bobbing/sliding/drawing motion. Also the way to make animated explainer clips for a CucoStudio video when there is no footage. Triggers — "animate a bird/character/logo in AE", "make an After Effects animation", "AE is open, create…", "build a motion graphic in After Effects", "animated diagram for my video", "draw this logo in AE". Includes a read-only probe and frame-based visual feedback (see the comp as images).
metadata:
  requires: [ae]
---

# After Effects shape animation (programmatic)

Drives the **already-running** After Effects to build vector animations from code. You write an
ExtendScript (ES3 JavaScript) that creates a comp, shape layers and motion, run it with
`ae_run_jsx`, and look at the result with `ae_inspect` frames. No clicking in AE, no terminal.

## How it runs

- `app_status` first: `after_effects.connected` must be true. If not, ask the user to open After
  Effects (CucoStudio's panel loads with it). `AE_BUSY` means a CucoStudio render is using AE —
  wait and retry.
- **Small scripts inline:** `ae_run_jsx {"script": "…"}`.
- **Bigger builds in a workspace:**
```json
workspace_open {"name": "bird"}
workspace_file {"name": "bird", "action": "write", "path": "stage1.jsx", "content": "…"}
ae_run_jsx     {"workspace": "bird", "file": "stage1.jsx", "args": {"comp": "Bird Animation"}}
```
- The value of the script's **last expression** comes back as `result` (wrap the script in an IIFE
  that `return`s a summary string, like `examples/bird.jsx`). Uncaught errors come back with the line
  number. `args` arrive as `CUCO.args`. Long scripts continue as a job (`job_wait`).
- AE refuses to write files from scripts until the user enables *Settings › Scripting &
  Expressions › Allow Scripts to Write Files and Access Network* — the tool's error says so.

For inspecting and debugging (not building), use the views from the `ae-context` skill:
`ae_inspect {"view": "tree", "options": {"comp": "^Bird"}}` after `{"view": "extract"}`,
`{"view": "exprs", "options": {"errors": true}}`, and `{"view": "frames", …}`.

Workflow — **probe → build → look → iterate**:

1. **Probe.** Run [examples/probe.jsx](examples/probe.jsx) (read-only): every comp with the active
   one starred, and the target comp's layer stack with parenting, keyframe counts and expressions.
   Or `ae_inspect` `extract` + `tree`. Never write ad-hoc probe scripts.
2. **Target.** "The open comp" = the starred active comp; else the project's only comp; if the
   project has none, create one (like `bird.jsx` does) and say which you used.
3. **Build — in stages, not one monolith.** Write a SMALL script per stage (comp + background +
   first part → run → next part → run …), starting from `examples/bird.jsx` patterns. AE keeps the
   project between calls and each run mutates it, so stages layer naturally. Small scripts fail
   small, are easy to fix, and let you frame-check between stages. Plan briefly, then write stage 1
   immediately — don't re-plan in later turns.
4. **Look.**
```json
ae_inspect {"view": "frames", "options": {"comp": "Bird Animation", "times": [0, 1, 2, 3, 4, 5]}}
```
   Frames come back as images (AE 2022+). Judge them like a director: everything on screen?
   stacked right? hitting the intended poses across time? Two nearby times must differ if something
   should move. Fix what you see, re-run, look again. Don't declare an animation done without having
   looked at frames at least once.
   - Can't see images? Fall back to the probe — check the layer stack, key counts and expressions
     against your plan — and tell the user you built without visual verification so they should
     preview it in AE.

### Rules every build script follows

- Wrap mutations in `app.beginUndoGroup("…")` … `app.endUndoGroup()`, with `endUndoGroup()` in a
  `finally`, so one run = one undo step and a mid-script throw can't leave the group open in the
  user's session.
- Wrap the script in an IIFE: AE's ExtendScript engine persists between runs, so top-level `var`s
  leak into the next script.
- Return a short summary string (what was built, layer count) as the IIFE's value.
- Never save the user's project unless asked; never `app.project.save()` an untitled project with
  dialogs suppressed (it silently writes `Untitled Project.aep` somewhere).

## Mental model for shape layers

This is the part that trips people up. Internalize it and the rest is easy.

**Properties are addressed by matchName**, not display name. Cheat sheet:

| Thing | matchName |
|---|---|
| Layer's shape contents root | `ADBE Root Vectors Group` |
| A group inside contents | `ADBE Vector Group` → its children live under `ADBE Vectors Group` |
| Ellipse / Rect / Star | `ADBE Vector Shape - Ellipse` / `- Rect` / `- Star` |
| Free-form path | `ADBE Vector Shape - Group` → set `ADBE Vector Shape` to a `Shape()` |
| Fill / Stroke | `ADBE Vector Graphic - Fill` / `ADBE Vector Graphic - Stroke` |
| Ellipse size / position | `ADBE Vector Ellipse Size` / `ADBE Vector Ellipse Position` |
| Fill color | `ADBE Vector Fill Color` (0–1 RGB, e.g. `[1, 0.54, 0.3]`) |
| Trim Paths (draw-on) | `ADBE Vector Filter - Trim` → `ADBE Vector Trim Start` / `ADBE Vector Trim End` |
| Layer transform group | `ADBE Transform Group` |
| Position / Anchor / Rotation / Scale / Opacity | `ADBE Position` / `ADBE Anchor Point` / `ADBE Rotate Z` / `ADBE Scale` / `ADBE Opacity` |
| Effects root | `ADBE Effect Parade` |

**Coordinate trick (do this every time).** Draw each part's shape at its **local origin
`[0,0]`** (e.g. ellipse position `[0,0]`, or path verts centered on the pivot), then place
the part by setting the **layer's** `ADBE Position`. A new shape layer has anchor `[0,0]`,
so local-origin geometry lands exactly at the layer position — predictable, and rotation
pivots around that point. For a limb that should swing from a joint (a wing at the
shoulder), author its path so the joint vertex sits at `[0,0]`.

**Z-order = build order, reversed.** `comp.layers.addShape()` inserts the new layer at the
**top** (index 1). So build **back-to-front**: background solid first, frontmost detail
last. (See the bird's far-wing → … → near-wing sequence.)

**Parent after positioning.** Set each part's comp-space position, *then* `part.parent =
ctrl`. Setting the parent preserves world position by converting the value into parent
space, so you don't do the math. A null at comp center with anchor `[0,0]` makes a clean
controller — animate the null to move/rotate/scale the whole rig.

**Logos and marks from an SVG.** If you have the mark as SVG text (from the brand's site via your
host's web tools), its path data converts to `Shape()` vertices + in/out tangents (cubic Béziers:
tangents are the control points minus the vertex). Build one path per subpath, even-odd fill for
holes, and redraw circles as real ellipses so they can trim-draw.

## Animating

Two ways; mix freely.

- **Expressions** — best for cyclic/organic motion, set via `prop.expression = "…"`.
  - Flap / bob / wag: `prop = amplitude*Math.sin(time*speed)`. Offset the phase per limb
    (`… + 0.5`) so they don't move in lockstep.
  - Slide across: `-350 + (time/thisComp.duration)*(thisComp.width+700)`.
  - Use `\r` to separate statements when building multi-line expressions in a JS string.
- **Keyframes** — best for precise/one-shot motion:
  ```js
  var p = layer.property("ADBE Transform Group").property("ADBE Position");
  p.setValueAtTime(0, [200, 540]);
  p.setValueAtTime(2, [1700, 540]);
  // optional ease:
  var ei = new KeyframeEase(0, 60);
  p.setTemporalEaseAtKey(1, [ei], [ei]); p.setTemporalEaseAtKey(2, [ei], [ei]);
  ```
  The ease-array length must match the property's dimension — spatial props (Position)
  take 1, but `ADBE Scale` is 3-D even on 2-D layers and takes 3. Don't hardcode it; use
  the `easeArr` helper in `references/extendscript-quickref.md`.
- **The curve follows the object.** Designed arrivals decelerate (70–90% incoming influence);
  departures accelerate into the cut; machines move at constant speed. Easy Ease on everything
  reads as a UI.

## Color

Shape/fill colors are **0–1 floats** (`[1, 0.54, 0.3]`), not 0–255. A `rgb(r,g,b)` helper
that divides by 255 keeps things readable (see the example). Solids via
`comp.layers.addSolid(color, name, w, h, pixelAspect)`; a Ramp effect (`ADBE Ramp`) gives a
quick sky/background gradient. For a CucoStudio video, take the colours from the style
(`style_get`), never invent them.

## Worked reference

`examples/bird.jsx` is a complete, runnable rig: gradient sky, a body/head/beak/eye/tail/
two-wing bird parented to a null, flying across with a bob and tilt while the wings flap and
the tail wags. Use it as the starting skeleton for new characters — swap the parts list,
positions, and expressions.

## Rendering out

The comp lives in AE for the user to preview (RAM preview) or tweak; usually just leave it open
and tell the user it's ready. When the animation is a clip for a CucoStudio video:
1. `workspace_open {"name": "…"}` → its `path`.
2. Render with the render queue into that folder (`ae_run_jsx` with `"args": {"out_dir": "<workspace path>"}`):
```javascript
var rq = app.project.renderQueue, it = rq.items.add(comp), om = it.outputModule(1);
// pick an H.264 or ProRes template that exists in this AE: om.templates lists them
om.applyTemplate("H.264 - Match Render Settings - 15 Mbps");
om.file = new File(CUCO.args.out_dir + "/bird.mp4");
rq.render();   // blocks until done; the tool turns a long run into a job
```
3. `media_import {"project_id": …, "path": "<workspace path>/bird.mp4", "attach_to_section_id": …}`.

Match the clip to the style's media slot aspect (`style_get` → `shot_list` → `frame`).
To check your own work while building, use `ae_inspect` frames — the render queue is for
deliverables.

## Troubleshooting

- Error comes back with a line number → fix that line; an empty `result` usually means the script
  didn't `return` anything.
- `AE_NOT_CONNECTED` → AE isn't open, or was opened before CucoStudio was running; ask the user to
  (re)open After Effects.
- Property `null`/`undefined` → almost always a wrong matchName or addressing a child group
  via the wrong container (`ADBE Vector Group` vs `ADBE Vectors Group`). Recheck the table.
- Shapes appear off-center / pivot wrong → geometry not authored at local `[0,0]`; fix the
  shape coords rather than the layer position.
- **Property refs go stale when siblings are added.** If you cache `var e = group.addProperty("ADBE Vector Shape - Ellipse")` and then add a stroke/fill to the same group, the `e` reference can become invalid — accessing `e.property(...)` throws `ReferenceError: Object is invalid`. Fix: after all operators are added, re-fetch from the parent: `group.property("ADBE Vectors Group").property("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").expression = "...";`. Always add all shape operators first, then re-fetch and set values/expressions.
- `Value array does not have N elements` on `setTemporalEaseAtKey` → ease-array length
  must match the property's dimension (Scale = 3). Use `easeArr` from
  `references/extendscript-quickref.md`.
- A method/property comes back `undefined` and you're *sure* it exists → you may have
  invented it. `references/extendscript-quickref.md` lists verified signatures and the
  usual hallucinations (`activeComp`, `item.type`, string-bracket access, …).
- Result reads fine but you haven't seen it → that's not done. Look at frames.
- **Shape group internal transforms** (`pg.property("ADBE Transform Group")` on a `ADBE Vector Group` child) can return null in some AE versions. If you need to rotate individual shape elements within a single layer, prefer separate layers per element over using intra-group transforms.
