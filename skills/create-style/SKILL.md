---
name: create-style
description: Create a CucoStudio style, a motion design system for video comms, from any starting point — a brand URL, a few images, a prompt or a single word, or a purchased After Effects template — and build it in the user's running After Effects through CucoStudio's tools (workspace + ae_run_jsx + ae_inspect), then register it with style_add and prove it with a real render. It gathers brand context, then designs a video-native graphic world. For a prompt or images that world is invented (material, image-making process, light, type that lives inside it); for an existing brand it grows out of the brand's own identity (exact colours, type, mark, photography). Use when asked to "make a style", "create a style for my brand", "create a design system", "build a look for videos", "turn this site/image/idea into a style", "convert this AE template into a CucoStudio style", or "use this brand in cuco". Read BEFORE writing any template or ExtendScript.
metadata:
  requires: [ae]
  optional_tools: [brand_extract]
---

# Create a CucoStudio Style

You are a motion designer building a **motion design system for video comms**. It is
a reusable look into which the app pours any story (narrated words with spoken timing,
plus optional media). The deliverable is a **visual world that moves**. Its frames
could only be video, its motion comes from how the image is made, and its type lives
inside that world. Files that parse are the floor, not the goal.

Three stages: **understand the brand → design the world (invented, or grown from an
existing brand's identity) → build and verify it in an engine.** Context is research;
the world is your design. Keep them apart: the commonest failure is transcribing the
research (usually a website) into the video. The opposite failure, for an existing
brand, is designing over its identity.

## How you work here (tools, not a terminal)

Everything on the user's Mac happens through CucoStudio's tools. Set up once per style:

1. `app_status` — `after_effects.connected` must be true to build (ask the user to open After
   Effects if not); note `styles_home` (where finished styles live, default `~/CucoStudio Styles/`)
   and `engines`.
2. **Workspace** = your working folder (brief, review log, builder scripts, frames):
```json
workspace_open {"name": "doyouplay", "template": "ae-style"}
```
   It returns the folder's absolute `path`. Write files with `workspace_file`; run builders with
   `ae_run_jsx {"workspace": "doyouplay", "file": "build.jsx", "args": {…}}`.
3. **Style folder** = `<styles_home>/<Style Name>/`: only what ships (the `.aep`, `footage/`, later
   `poster.gif`). Your builder creates it and saves the `.aep` there with ExtendScript
   (`app.project.save(new File(styleDir + "/Name.aep"))`); `style_add` registers it.
   Bringing in files you made (drawings, plates)? See "Getting your files into the style folder".
4. **Test story** = `project_create {"name": "<Style> · test story"}`: brand imagery you bring in
   with `media_import {"url": …}` lands here. You can look at any imported file
   (`media_frames {"target": <absolute_path>}`), and it doubles as media for the end-to-end render.
5. **Step by step?** If the user asked to review as you go, `app_checkpoint` at the natural points —
   the brief and world (Step 2), the first shot frames, the first end-to-end render — then
   `job_wait` the checkpoint and follow the answer (continue / changes + note / stop). Show style
   results with `app_show {"style_id": …}` or `{"version_id": …}`.

Never write into CucoStudio's own data folders; the style folder in `styles_home` and your
workspace are yours.

### Getting your files into the style folder

Plates you made outside CucoStudio (drawn in your host's sandbox, for example) belong in
`<styles_home>/<Name>/footage/`. Sort this out **before** you draw a large set:

1. **Your host can reach the user's folders?** Create the style folder first (a short `ae_run_jsx`:
   `new Folder(d).create(); new Folder(d + "/footage").create()`, with `d` = the style folder), then ask for access to **that folder
   only** and say what it is for.
2. **Your host has no folder access at all?** Write each file into the workspace with `workspace_file` (`"encoding": "base64"`,
   one file per call, 8 MB max), then copy it to `footage/` with `File.copy` in an `ae_run_jsx`
   script. Draw several pieces on one transparent sheet and crop them in AE to keep the number of
   files low. Simple shapes are better built as AE shape layers.
3. **Too many files for that?** Ask the user to drop them into `footage/` themselves.

**An unanswered permission prompt is a no.** Say in the chat what you need and why, carry on with
work that doesn't depend on it, and wait. Option 2 is not a way around it: use it after a declined or
unanswered prompt only if the user agrees in the chat. Never route files through another style's folder, or use
an After Effects script to reach a folder the user hasn't let you into. If a delete is refused, ask;
don't have After Effects do it.

## Step 1 — Gather context (understand, don't copy)

Starting points, alone or combined:

| Given | Go to |
|---|---|
| a brand URL | 1a |
| a few images (moodboard, product shots, past work) | 1b |
| a prompt, a described aesthetic, or a single word ("steel") | 1c |
| a purchased AE template (.aep + package) | 1d, the exception: there the template IS the world |

Every path ends in a **brief** (`BRAND.md` in your workspace; shape in
[example-brand.md](./example-brand.md)). It covers:
- who the brand is, who it talks to, and its voice
- the 3-colour core and the type character
- its **image language**: what its imagery is made of, and what it says
- anything visual the brand owns: a mark, a mascot, a product, a material, a place

**Context, not template.** A website is an interface for scrolling and clicking. Its
components carry no brand identity, and none of them go into a video style:
- cards, pills, rounded corners, 1 px borders
- eyebrow labels, nav, info strips, hero layouts
- CSS easing curves, fade-up-on-scroll reveals

From the site take who the brand is, how it talks, its colours, its type, and its
imagery with what that imagery says. Leave the interface behind.

**A style carries no content.** It is aesthetics only, and the story brings the
content. Nothing in it may read as information: no numbers or counters, dates,
names, slogans, or photos of specific people. The textBlock sample is the only
text, and the director replaces it. Decoration must be evergreen design: shape,
material, layout, the logo. The section index may vary the design (a crop, a
composition, a colour) but never appears as a number. SALF 29N failed this: it
baked in a section counter ("01" to "06"), the "29N" election date and the
candidate's portrait.

**An existing brand's identity is not context: it is the material.** What gets
dropped is the interface, never the identity. Keep all of these:
- its colours, rendered as real fields at their exact hex
- its typefaces and their gesture (an italic aside, a weight contrast)
- its mark and the shapes it is built from
- its own photography, shown whole

HCD v2 failed this. It invented a "Hialeah afternoon sun" world, and the 3D light
turned the navy into dusty violet and the cream into peach. Slats ran across the
clinic's portraits. The client's verdict: "worse than before, it doesn't feel like
their brand".

### 1a. A URL

**Truth comes from the RENDERED page, not the source code.** Reading HTML/CSS
alone has two known failure modes (both hit on a real build):
- **Dominance inversion** — counting color occurrences in code weights accents
  (used in many rules) over the field color (declared once, covers 60% of
  pixels). Dominance is an AREA question, answerable only from rendered pixels.
- **Fallback-font trap** — `font-family` stacks list the webfont first, but a
  code-only fetch can't confirm it loaded, so you end up designing with the
  fallback (e.g. Times New Roman standing in for a light Didone).

CucoStudio's own brand extractor (`brand_extract`) is **not available yet** in this build. Use
your host's tools, best first:

1. **Rendered pass** (authoritative for palette + type + imagery). If your host has a browser
   tool that can screenshot and run page JavaScript: take full-page screenshots, then run the
   probe in [extraction-notes.md](./extraction-notes.md) in the page. It returns the `@font-face`
   rules (real font names + files), computed styles per typographic role (family, weight, casing,
   tracking, leading), CTA/interactive colours (accent candidates: the accent is found by salience,
   never by area rank) and the page's **largest images, background images, video posters and inline
   SVG marks** by rendered area.
   - Only web fetch (code)? Then palette dominance and the font are **hypotheses**: confirm them from
     the brand's images (below), or ask the user for a screenshot of the site.
2. **Look at the imagery.** Bring the largest images into the test story and look at them:
```json
media_import {"project_id": 77, "url": "https://brand.example/hero.jpg"}
media_frames {"target": "<absolute_path from the import>", "count": 1}
```
   Your visual judgment of dominance and character overrules any number. Describe:
   - the medium (photo, illustration, 3D, scan)
   - the light, distance, grain and edge quality
   - what is depicted, and the process that made it

   Rationale + deeper techniques: [extraction-notes.md](./extraction-notes.md).
3. **Bot wall** (a challenge page instead of the site, e.g. Cloudflare): use the latest Wayback
   snapshot, `https://web.archive.org/web/<timestamp>if_/<url>` (timestamps from
   `archive.org/wayback/available?url=<host>`).
4. **Content pass** (web fetch/search): what the product IS, brand voice, copy tone, and links to
   the brand's films, social and press. A brand's video presence is richer context than its site:
   look at it when it exists.

From the rendered evidence, identify the **60/30/10 split** (Dominant field /
Secondary / Accent) using pixel shares + your eye — not code frequency.

**Fonts**: take the family from `@font-face`, not the fallback stack. Check what is installed on
the Mac from After Effects (AE 2024+):
```javascript
var f = app.fonts.allFonts, out = []; for (var i = 0; i < f.length; i++) for (var j = 0; j < f[i].length; j++)
  if (/Didot|Newsreader/i.test(f[i][j].postScriptName)) out.push(f[i][j].postScriptName); out.join("\n");
```
If the real font isn't installed, either ask the user to install it (give them the download page;
AE 2025 picks up fonts installed while it is running), or characterize its anatomy (Didone ·
transitional · grotesque · geometric · humanist · slab · mono), check its weight (a 300-weight
display reads very differently from a 700), and pick the closest INSTALLED substitute by anatomy +
weight (e.g. Sigurd Light, a high-contrast Didone → Didot; Courier Prime → Courier New).

Bring key assets (logo/SVG marks, hero art, product shots) into the test story with
`media_import` — as reference and as possible material, not as layout. An SVG mark is best rebuilt
as shape layers from its path data (ae.md, "Trace a logo").

### 1b. A few images

View every image (`media_import` the files into the test story, then `media_frames` on each
`absolute_path`, or read them directly if the user attached them to the chat). Sample the palette
by eye and by reading pixel colours in AE if needed. Then describe the **image language** as
precisely as a cinematographer or printer would:
- the medium, the light, the colour behaviour (inks, light, dyes)
- texture and grain, edge quality, density, depth
- the process that made the images

Images are evidence of an aesthetic. The world you build can go beyond them, but
it must feel like it came from the same hands. When images arrive with a brand
name, also run 1a/1c for the context.

### 1c. A prompt or a word

There is no reference, so write the brief yourself:
- one sentence on what the subject MEANS (steel → precision under stress), not
  what it looks like
- who will watch, and what they should feel
- where this aesthetic lives in the world: film, print, objects, places,
  processes

Then move to Step 2. The literal reading of a word is the stock-template one
(see the taste check).

### 1d. A purchased AE template

The template IS the design context, and its motion language is part of the
aesthetic. Follow "Converting a purchased AE template" in [ae.md](./ae.md):
- have the template open in AE, then `ae_inspect {"view": "template"}` for its mechanics
- render ground-truth frames from the template's own final comp FIRST
- stay inside that world: house enter/exit vocabulary dilutes it

Consider keeping the template's native resolution/fps. Step 2 is mostly answered by
the template, so skip to Step 3.

## Step 2 — Invent the world (the design step)

The brief says who the brand is. Expand, don't transcribe: the target is the brand's
title sequence or brand film, not its website playing as a video. How much you
invent depends on the starting point:
- **A prompt, a word, or a few images with no established identity.** What the
  video world looks like is your decision. Invent the material, the process and the
  light (2a–2g).
- **An existing brand with a visible identity** (a logo, a palette, its own
  photography). The world grows out of that identity: a motion system and
  compositions built from the brand's own parts. Possible sources, not a recipe:
  - the mark's shapes become windows, wipes and strokes
  - the type's gesture becomes an event
  - the photography is the hero
  - the exact colours are the fields

  Don't bring in an outside metaphor (weather, sunlight, a place, a material)
  that re-lights its colours or covers its photos. Material and texture are
  allowed only if they leave the identity intact.
  [hcd-smile](./examples/hcd-smile/) shows brand fidelity. Don't reuse its motion
  or layouts.

**Don't converge on the last style.** HCD Smile and SALF 29N came out as one video
in two palettes:
- the same serif, rising line by line out of baseline windows
- the same block of text bottom-left under a photo window, with the lockup top-left
- a giant tone-on-tone graphic, and a last phrase turning to the accent colour
- the same 7-shot skeleton, with cuts through an empty field

SALF was forked from HCD's builder, and this step read as a recipe. So:
- **Register and tempo first**, from the brand's video, social and print presence,
  not its website: how fast it cuts, how loud its type is, how it moves. A rally and
  a dental clinic don't share an easing curve.
- **Design type motion, layout grid and transitions fresh**, and write them down
  before building. Check the plan against the "Its look (don't repeat)" column of
  the examples table. Repeating more than one of those means redesign.
- **Reuse only infrastructure** from examples: the typeset layer, controller timing,
  fit-safe reflow, cover-scale, the casting test. Never their line stacks, layouts
  or transitions. The shot count and kinds come from the design; the contract only
  needs text-only, text + media and media-only.

Write these down, in order, in `BRAND.md`; they are the style. (Step-by-step mode: checkpoint
here, before building.)

### 2a. The world: a material and a process

What is a frame MADE of, and what process makes the image? Write one sentence for
each. Registers to calibrate the ambition (examples, not a menu):
- ink soaking into newsprint
- cyanotype exposures developing in a tray
- light through reeded glass
- cut paper under a rostrum camera, lit from one side
- two-colour risograph plates drifting off register
- engraved security paper
- a single object turning under a softbox
- chalk on slate, neon smeared across wet asphalt
- a culture growing in agar (for a biotech)
- a long exposure of headlights (for logistics)

Sources for the world:
- **the brand's image language** (a painterly illustrator → paint)
- **its product or material** (a coffee roaster → smoke, crema, burlap)
- **its place**
- **a metaphor for what it does** (an accounting firm → ledger engraving and
  guilloche)

**Empty-frame test.** Describe a frame with no media and no words. If the answer
is "a colour field with a soft gradient", you don't have a world yet. For a
brand-led style these pass: an exact brand field carrying a graphic built from the
mark (a supergraphic, or a window in the shape of the mark), or a sheet of brand
colour in motion.

### 2b. The signature: a process verb

Name the image-making process in motion as ONE verb, for example:
- burn, soak, bleed, etch, print, expose, develop, refract
- erode, grow, fold, cut, press, smear, scan, condense, crystallize, weave

It is the style's punctuation: budget it to the moments that matter, not every
phrase. Rigid moves (slide, fade, scale, glide, rise, pop) only place things.
They are never the style.

Rules that turned HCD v1's mediocre motion into v3's:
- **Every move has a cause**: its own speed (an edge that bends while moving),
  the mark's drawing order, the voice. One uniform rise on every line has none.
- **Few mechanics, many compositions.** Three mechanics recombined across seven
  shots: the mechanics give consistency, the layouts give variety.
- **Transitions are one system.** The caster picks the shot order, so any shot must
  be able to follow any other. Passing through an empty field is one answer, not
  the default. A shared state works better: every shot opens out of it and closes back
  into it, so each cut is a match cut, taken at speed.
- **The curve follows the object.**
  - Machines (a motor, a roll, a clock arm) move at constant speed with short ramps.
  - Designed arrivals decelerate (70–90% incoming influence). Departures accelerate into the cut.
  - Duration grows with distance.
  - Stage one thing at a time.

  [animation-reference.md](./animation-reference.md) has the numbers. FILA20 v1 measured as
  hold, cut, hold: the world was right and the motion was absent.

### 2c. Type lives in the world

Choose the **type voice**: families, weights, case and tracking from the context,
or chosen by rendering a specimen of installed candidates in AE and looking at the frames. Then
decide **how type exists in the material**, for example:
- printed into it, or debossed into it
- cut out of it, or exposed through it
- projected onto it, or casting shadows on it
- a window into a plate, or a lens that bends what's behind

Type floating above a background is the web default; avoid it.

### 2d. Palette

Three hex from the context: dominant field, secondary ink, one accent. The world's
light and material create in-between values (shadow, highlight, ink density,
glass tint). Derive them from the three inside expressions, so a palette swap
propagates. Spend the accent on one meaningful use.

### 2e. Media becomes material

Story media enters the world through its process:
- screened and printed as plates
- projected onto surfaces, or seen through the glass
- exposed, soaked in, cut into, or burned in

Duotone/tint/scrim/grain is the minimum treatment, never the idea.

### 2f. The trinity drives the world

Every style has three sliders the user (and the caster) set per video. They must change the
image-making process, not just nudge positions. Write one sentence per axis:
- **FORM** (structural ↔ abstract): how far the process transforms the image,
  from crisp and literal to dissolved, painted or abstracted
- **FLOW** (static ↔ kinetic): how alive the material is, from a still print to
  boiling, flowing or drifting
- **PRESSURE** (low ↔ high entropy): how much the process disorders things,
  from clean registration to misregistered, eroded, scattered or fractured

For a brand-led style the axes bend the system's geometry and tempo (the mark's
radius, edge depth, speed, stagger), never the brand colours or how much of a
photo shows.

### 2g. Canvas

1080×1920 vertical (default), 1080×1350, 1080×1080, or 1920×1080. Match the
world's energy.

### Source the material

A world needs material, and ExtendScript alone draws little of it convincingly.
Combine:
- **In-engine procedural matter.** For AE, [ae-techniques.md](./ae-techniques.md)
  covers fractal matter, displacement and refraction, halftone print, 3D light
  and shadow, time, marks, and generative vector work.
- **Generated plates and loops** — only if your host has such a tool (an image/video generator,
  a 3D renderer): textures and backplates, living loops of ink, smoke, light or fabric, renders
  of an object or a light study.
- **Real material**: scans, textures and photographs found with your host's web search (mind the
  licence), or the user's own filmed or scanned material.
- **Bake it in AE**: an expensive procedural layer rendered once to a looping clip.

Generate MATERIAL, not finished pictures: paper, ink blooms, caustics, film burns,
smoke, fibres, light leaks, all designed to loop and to be composited. Ship them
in `<style folder>/footage/` (absolute paths survive the copies CucoStudio makes for each
render): import a file with `media_import` (it returns `absolute_path`), then copy it into
`footage/` from your builder with ExtendScript (`new File(src).copy(dst)`); or render baked
matter from AE's render queue straight into `footage/`. Drive plates with the controller and the
trinity: a plate is matte, map, texture or light, never a static backdrop.

### Taste check

**Material is not the enemy; decoration without a concept is.** The first "steel"
shipped brushed-noise plates, rivets, Bevel Alpha + CC Light Sweep chrome and
orange sparks, and was rejected as tasteless. Each effect was a stock preset
signalling "metal". The rebuild that shipped started from a concept (steel →
precision under stress) and one mechanic (shear bands locking flush with a seam of
light). It did not succeed by having less material.

Ask of every layer: does it express the world's process, or decorate? These are
decoration:
- presets used as found
- lens flares, generic particle bursts
- glow on everything
- grain + vignette as the "finish"

Authored is fractal noise tuned into the burn of THIS paper, or a light that
behaves like the softbox in a product film. Choose type by rendering a specimen
and looking. See [examples/steel/](./examples/steel/).

### Slop signatures: you rebuilt a website if you see these

- type floating over a colour field with a radial-gradient "glow" or "light pool"
- hairlines, eyebrow labels, info cards, rounded rects, pills
- every motion is a fade/slide/scale/blur reveal staggered per word or line
- grain + vignette as the only texture
- the text-only shot is typography and rectangles
- **The CSS test**: could this frame be rebuilt in HTML/CSS in an afternoon? Then
  it isn't using the medium.

### Boredom check: design for the text-only story

Most real stories are narration with no media, so the caster reuses the text-only
shots for most sections. Those shots carry the video, and they need the WORLD, not
just layout:
- **The world evolves across the video**: the material changes state (the print
  ages, light moves through the day, the ink spreads, the glass fogs).
- Several compositions that change per phrase, driven by the director's phrase
  markers, with type scaled to fill each composition's zone.
- An event/quiet rhythm, so the signature punctuates instead of becoming a tic.
- A landing composition for each section's last phrase.

A second "steel" had two text-only shots with the same composition and the same
shear on every phrase. Its 39 s video was correct and boring. Before calling a
style done, render a text-only story of 6+ sections and watch it at speed.
[examples/steel/](./examples/steel/) has the phrase→composition engine; it
supplies the mechanics, and the world is still yours to add.

## Step 3 — Route to an engine

`app_status().engines` lists what this CucoStudio can render. Today that is After Effects.

| Engine | Playbook | When | Requires |
|---|---|---|---|
| After Effects | [ae.md](./ae.md) + [ae-techniques.md](./ae-techniques.md) | The production engine. A compositor for material worlds: procedural matter, generated plates, 3D layers with light and shadow, time effects | AE running with CucoStudio's panel connected |
| WebGFX | [webgfx.md](./webgfx.md) | Typographic, print, kinetic-caption and shader (canvas/WebGL) worlds | only when `engines` lists it |
| Blender | [blender.md](./blender.md) | True 3D: objects, materials, lighting, camera moves | only when `engines` lists it |

When only After Effects is available, build in AE: a world that wants true 3D becomes AE 3D
layers with light and shadow, or AE plus rendered plates if your host has a 3D tool. Tell the user
when the world would have suited another engine better.

Read the chosen playbook fully before building. Each playbook contains the
engine's contract, craft techniques, and its own verification loop.

## Step 4 — The shared finish line (every engine)

A style is DONE when all of these hold — never stop at "files exist":

Import and run one real E2E after the first two shots work, not at the end. The
director's fit, casting and timing only show there: HCD Smile's dead air, ragged
lines and mistimed writing never appeared in previews.

**The feedback loop.** Keep `REVIEW.md` in the workspace, with one entry per round:
- the user's words, verbatim
- the measurement that explains them (frames, per-frame speeds, timings)
- the change
- the measurement after, from the same storyboard as an A/B pair of versions

Show the user the A/B and the numbers, not adjectives. Turn every correction into a check you
run on every later round, and tell the user which durable lessons belong in this skill
([examples/fila20/REVIEW.md](./examples/fila20/REVIEW.md) is the model).

1. **Visually verified**: you rendered frames at enter / mid / exit moments
   for every shot and LOOKED at them (each playbook says how). Two nearby
   enter frames must differ — motion must be real. Iterate at least twice.
   Then judge the world:
   - the text-only shot passes the empty-frame test
   - no slop signature is present
   - no frame passes the CSS test
   - the media is visibly transformed by the world's process (for a brand-led
     style: placed and moved by the brand's system, never covered)

   Judge type size and detail at FULL resolution (`media_frames {"width": 1080}` or
   `ae_inspect` frames with `"scale": 1`). On contact-sheet tiles, 100 px type looked like 50 px
   and nearly sent a correct layout back for rework.
1a. **Motion verified: stills can't show it.** On every E2E render:
   - **Energy between cuts.** `media_frames {"version_id": …, "count": <4 per second>, "sheet": true}`
     and look for long still stretches between cuts: the frame must not hold dead between events.
   - **Curve shape and speed, as numbers.** Sample a moving property at every frame in the shot comp
     (`ae_run_jsx`: `valueAtTime(t)` for each frame, print the distance moved per frame). A
     designed arrival peaks in the first 15–30% and tails to 0; a machine is flat with 1–2 frame
     ramps; a KINK is a one-frame speed jump. Re-measure at every trinity extreme.
   - **Speed and blur.** Fast edges have motion blur, and cuts land at speed or on a match: look at
     consecutive frames across a cut (`media_frames` with `times` one frame apart).
   - **Voice.** Events sit on phrase starts (phrase times from `ae_inspect {"view": "phrases"}` on
     the built render project).
1b. **Brand fidelity (existing brands)**:
   - Each brand hex must appear in the rendered frames as a field, not as a lit or tinted
     approximation (look at full-size frames; read pixel values in AE when in doubt).
   - The brand's photography must be visible and uncovered.
   - Before calling a version better, render the previous version and the new one through the SAME
     test story (two versions of one story) and compare `media_frames` at the same `times`, side by
     side.
   - For a restyle, show style frames for a new direction before the full build.
2. **Trinity does visible work**: form / flow / pressure each change the
   output, and at least one axis changes the world's process, not just positions or opacity.
3. **Registered in CucoStudio**:
```json
style_add {"folder": "<styles_home>/Doyouplay", "name": "Doyouplay"}
→ job; job_wait until done → the style + its validation report
```
   The validation is the panel's own check (fonts, palette, shot list, missing footage, substitute
   fonts): fix anything it flags and `style_refresh {"style_id": …}` after editing the `.aep`.
   Run `ae_inspect {"view": "extract"}` right before `validate`, and check that the project named in
   the result is this style: `validate` reads an extraction, so an old one can pass or fail the
   wrong file.
   `AE_BUSY` = a render is using AE; wait and retry. Before retrying a failed add, check
   `style_list` — it may have been created.
4. **Smoke-rendered E2E** through a real story (the cuco-studio skill). The storyboard must cast
   EVERY shot. At pressure 0 the caster always picks the best match by media aspect ratio and by
   the section's AVERAGE phrase length (each sentence becomes a phrase; shots smaller than the
   longest phrase lose). So write it from the shot list (`style_get` → `shot_list`): one section
   per shot, its sentences at or just under that shot's `chars` (punctuation counts: "Fresh
   ideas." is 12 characters and loses to an 11-char shot), media at its `frame` aspect (no text
   for media-only shots). A 7-section test that ignored this never rendered 4 of HCD Smile's 7
   shots. Then `video_render {"project_id": <test story>, "style_id": …}`, `job_wait`, and sheet
   the whole video at 4 fps to look at the cuts: enter + exit dead air (an empty field) adds up
   fast. HCD Smile lost ~0.6 s per cut until enters were cut to ≤ 0.8 s and exits to ~0.5 s. In a
   muted render the word markers spread to the section's end, so a beat after the last word (an
   underline) barely shows: check landing beats with a voiced render. Muted styles render
   fastest; a `voice_sample.wav` in the style folder later adds a cloned narration voice — never
   invent another voice mechanism. Heavy procedural worlds must also render fast enough (see
   "Render cost" in [ae-techniques.md](./ae-techniques.md)).
5. **Poster**: build it from the actual render:
```json
style_refresh {"style_id": 91, "poster_from_version_id": 412}
```
   CucoStudio cuts `poster.gif` from that version and updates the style card live. Check it with
   `style_get` (poster frames) and `app_show {"style_id": 91}`.
6. **Style folder is CLEAN**. The delivered folder (`<styles_home>/<Name>/`) contains ONLY what the
   app and the designer use:
   - exactly one `.aep` at root
   - `poster.gif`, optional `voice_sample.wav`, optional `manifest.json`
   - `footage/` with the material plates the project references

   The designer iterates at the After Effects level, so never put BRAND.md, builder/verify scripts,
   frames or extraction notes there: they live in the workspace. If a build proved a new technique
   end-to-end, tell the user — its BRAND.md + builder are candidates for this skill's examples.

## Examples: what each one teaches

The full builder source is bundled for **steel**, **hcd-smile** and **fila20** (plus
`sidecarsun-rise/bench.jsx`); the others ship their `BRAND.md` (and `REVIEW.md`) only. To reuse a
builder, read it, adapt it, and write your version into your workspace. Each example's
`build-final.jsx` shows the entry pattern (`CUCO.args.style_dir`, save into the style folder).

The first four examples in the table predate the doctrine above. Mine them for
**engineering** (the contract, phrase engines, masks, performance). Graphically,
they are what this skill now steers away from: type on a field with gradient light.
Don't copy their look. The builds after the table are the current references.

| Example | Learn from it | Its look (don't repeat) |
|---|---|---|
| [hermes-cobalt](./examples/hermes-cobalt/) | rendered-page extraction (dominance inversion, fallback-font trap) → BRAND → builder → verification | type + repeater rays poster |
| [steel](./examples/steel/) | word → concept; multi-copy mask shear; per-phrase layout engine; event/quiet rhythm | thin caps on black, light-sweep gradients |
| [hialeah-dental](./examples/hialeah-dental/) | two-font Source Text; furniture that doesn't replay on every cut | the clinic's website hero, nearly verbatim (its identity was right: [hcd-smile](./examples/hcd-smile/) keeps it) |
| [sidecarsun-rise](./examples/sidecarsun-rise/) | render performance (mainComp holds only mainControl); eclipse mark; plates that only move up | web sections as plates under a radial glow |
| [hcd-smile](./examples/hcd-smile/) | brand fidelity; the typeset layer (performance); mark-shaped windows; speed-bent sheets | serif lines rising out of baseline windows; text block bottom-left under a photo window; lockup top-left; giant tone-on-tone mark; landing phrase in the accent |
| [salf-29n](./examples/salf-29n/) | Extract light/ink reveal; bot-wall extraction; manifest-driven casting test | HCD Smile again (same engine, layouts, skeleton), plus baked content: a section counter, a date, the candidate's portrait |
| [salf-cinta](./examples/salf-cinta/) | register from posters and reels; one device (tape) for type and media; a line layer per line, sized strips; the reflow read once (performance) | heavy italic caps on torn strips pulled in sideways and ripped off; tilted taped-up prints; hard cuts with everything in place; 6 shots |
| [fila20](./examples/fila20/) | the brand's name as the world (row 20 → the cinema screen); traced vector logo; persistent logo; empty sections → brand shot; 24 fps. v2 (style 84): the motion system from fundamentals, with one masking motor, a shared-state transition, curves as keyframes on mainControl, a constant-speed whole-pixel credits roll and subtitle timing, measured A/B | black masking re-framing a lit white screen to each phrase, closing to a scope band at every cut; end-credits roll; the logo ring as leader sweep and changeover cue; subtitles under or burned into stills |
| [orangedot](./examples/orangedot/) | from one style frame (a type-specimen sticker sheet): a **live die-cut** (ae-techniques §14), so the sticker is an offset of its own ink; DIVIDE (every shot buds out of a seed dot and fuses back into it at the cut); the text comp IS the whole sticker (full frame, not collapsed: 3 copies, 1 render); section envelope plus a body that grows line by line with the voice; exact advance widths; braille of the phrase embossed at a constant rate | outlined grey stickers on a red-orange field; condensed black grotesk beside fused six-petal flowers; wide spread caps under a black conveyor strip; photos screen-printed in 3 inks in a black panel |

The first world-first build is [letterpile](./examples/letterpile/): one style frame →
BRAND (brief + world) → 7 shots, smoke-rendered through CucoStudio (style 78). Learn
from it:
- per-letter stacking driven by phrase markers, safe for the director's fit
- director-fit emulation for previews
- giant letters taken from the section's own words, in a pile that grows with the
  section index
- media flattened into the palette, and a die-cut backing for type over photos

Its register is flat graphic because the style frame is. Its trinity is not wired
yet.

The same clinic was built three times, and the three versions are the lesson:
- **[hialeah-dental](./examples/hialeah-dental/) (v1).** Read as the brand, but the
  design was mediocre: the website hero transcribed, with a generic glow and
  static type.
- **[hcd-afternoon](./examples/hcd-afternoon/) (v2).** Rejected as off-brand. It
  invented a world (afternoon sun through a jalousie window on stucco) that
  re-lit the brand's colours and striped its portraits. Its techniques are sound
  and reusable for worlds that own their light:
  - shadow-only occluders, and type as a cast shadow
  - words written in light through a Set Matte stencil
  - photos projected by a light (Light Transmission)
  - a procedural palm frond
- **[hcd-smile](./examples/hcd-smile/) (v3).** The reference for brand fidelity (not for motion or layout).
  It keeps v1's identity exactly (navy, cream and peach fields; Newsreader with
  the italic aside; the clinic's portraits) and builds the system from the
  monogram:
  - sheets of brand colour rise with a smile-curved edge that deepens with speed,
    and every cut lands on cream
  - photos sit in D-cup windows: the outline draws like the logo stroke, and the
    photo fills the cup like a rising level
  - the italic landing line is written on as it is spoken, then underlined by a
    drawn smile
  - a giant tone-on-tone D frames the text-only shots

  It is also the performance reference: a per-shot "typeset" JSON layer took it
  from 4.8 s to 0.06–0.14 s/frame (see ae.md).

[salf-29n](./examples/salf-29n/) is the convergence failure described in Step 2. Keep
its techniques (Extract light/ink in ae-techniques §13, the casting test), not its look.
[salf-cinta](./examples/salf-cinta/) is its redo (style 82): register taken from the
brand's posters, reels and Telegram, and checked against the don't-repeat column
before building (see its BRAND.md).

The tested building blocks of a material world live in
[ae-techniques.md](./ae-techniques.md) and its runnable lab,
[ae-techniques-lab.jsx](./ae-techniques-lab.jsx).
