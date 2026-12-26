---
name: source-visuals
description: Find one matching picture per section of a video script and put it on the story in CucoStudio — the routing layer that decides, section by section, between web search (specific people, brands, places, current events) and a local image library or the user's own folders (moods, abstract concepts, scenes), handles the specific-person licensing reality, inspects every candidate for space/time/aesthetics fit with the style, imports the winners with media_import onto their sections, and keeps a manifest. Use when a story already has its narration split into sections (or you just wrote it) and needs visuals. Triggers — "find images for my video", "source visuals for these sections", "add pictures to each section", "illustrate this script", "b-roll for my story".
---

# Source visuals

Source one image (or clip) per section of a narration, inspect each one for fit across
**space**, **time** and **aesthetics**, and attach it to its section in CucoStudio.

## First: what do you have?

- **The story**: `project_find` → `storyboard_get` (section ids + texts). Or the sections you just
  wrote with `project_create` (the `cuco-studio` skill).
- **The style**: `style_get` → the media slot (`shot_list` entries with a `frame`: its aspect is the
  canvas your pictures fill), the palette and the poster frames. Pick pictures that live in that
  look.
- **Sources**, in order of what's available:
  - your host's **web search / web fetch** (always the fallback);
  - a **local image-library tool**, if your host has one (semantic, colour or luminance search over
    the user's own vault) — use it as the primary source for moods and scenes;
  - **the user's own folders** (`media_probe {"target": "<folder>"}` lists the files; look with
    `media_frames`).

## Source decision

Analyze each section's text to choose the source:

```
Contains a specific person / brand / product / event? ──yes──→ WEB
                    │ no
References current events / news? ─────────────────────yes──→ WEB
                    │ no
Abstract concept / mood / aesthetic? ──────────────────yes──→ LIBRARY (or WEB stock)
                    │ no
Generic scene / setting? ──────────────────────────────yes──→ LIBRARY (or WEB stock)
                    │ no
                  WEB (fallback)
```

| Section text | Source | Why |
|---|---|---|
| "The morning sun breaks over mountains" | library / stock | abstract landscape |
| "Elon Musk announces new venture" | web | specific person |
| "A feeling of melancholy pervades" | library / stock | mood |
| "The 2026 Olympics opening ceremony" | web | current event |
| "Children play in cobblestone streets" | library / stock | generic scene |
| "The iPhone 17 launch event" | web | branded content |

For each section: extract 2–3 visual concepts from the text, search, look at the top candidates,
score them (below), keep the best, or try different concepts / another source.

## Looking at candidates

You must SEE a picture before choosing it. Bring a candidate into the story without attaching it,
then look:
```json
media_import {"project_id": 41, "url": "https://images.example.org/photo-123.jpg"}
media_frames {"target": "<absolute_path from the import>", "count": 1}
```
(URL imports may come back as a job: `job_wait` it.) Or look at it with your host's own image view
if it has one. Candidates you reject stay unattached in the story's media; that's fine.

### Inspection criteria

**Space**
- Room for the style's captions? Where does the style put text (`style_get` poster frames)?
- Subject placement (rule of thirds, centered) and the slot's aspect: a 16:9 photo in a square
  slot loses its sides.
- Scale matches the narration (intimate vs grand)?

**Time**
- Era/period matches the text?
- Lighting appropriate (day/night, season)?
- Timeless or dated?

**Aesthetics**
- Resolution sufficient (1920×1080+ for full-bleed slots)?
- Colour palette fits the style and the neighbouring sections?
- Consistent with the other assets?

Verdict per candidate: ACCEPT / REJECT / MAYBE, with one line why.

## Web search

- **Stock** (Unsplash, Pexels): `site:unsplash.com <concept>`. An Unsplash photo imports directly
  from its download URL: `https://unsplash.com/photos/<photo-id>/download?force=true`.
- **Public figures, places, events**: Wikimedia Commons (check each file's licence), official press
  kits and newsroom pages.
- Go straight to the web for: specific people, brands, logos, current events, specific locations
  ("Eiffel Tower at night"), technical/scientific imagery.

### Specific people: the licensing reality

Searching stock sites for specific people (Steve Jobs, celebrities, executives) returns action
figures, book covers, fan art — not photographs. Real photos of specific people need licensed
sources (Getty, AP), official press kits, or public-domain/Commons archives with a usable licence.

**When you can't source the person, evoke their context:**
```
Narration: "Steve Jobs once said: Stay hungry, stay foolish"
Alternative: an Apple device on a minimal desk (innovation)
             a dark stage with a spotlight (keynotes)
             typography on black (let the quote speak — or a text-only section)
```
Record it honestly in the manifest (`limitation_note`). Tell the user which sections use a
conceptual alternative.

## Visual composition: make the set musical

Beyond matching single sections:
- **Colour continuity.** After the first pick, favour neighbours that share or deliberately answer
  its dominant colour (warm → warm → a cool contrast at the turn of the story).
- **Luminance rhythm.** Plan brightness across sections (0–100): bright opening (70–90), a darker
  introspective beat (20–40), rising action (50–70), a high-contrast climax. A black & white image
  is a natural pause in a colour sequence.
- **Motifs.** When an image should recur (a callback to section 1 at the end), find a similar one
  — a library tool's "similar" search, or a second photo of the same subject.

## Attach and record

Attach the winners:
```json
media_import {"project_id": 41, "url": "<winner url>", "attach_to_section_id": "<section id>"}
```
(or, for a candidate already imported: `storyboard_edit` with
`{"op": "attach_media", "id": "<section id>", "media": <its media_ref>}`). Check `storyboard_get`
first if the user may be editing (`user_editing: true` → ask).

Keep a manifest in a workspace (`workspace_open {"name": "<story>-visuals"}`, `workspace_file` →
`manifest.json`) so choices are reviewable and repeatable:
```json
{
  "sections": [
    {"id": 1, "section_id": "sec_…", "text": "The ocean stretches endlessly...",
     "source": "web: unsplash", "source_url": "https://unsplash.com/photos/…", "query": "dramatic coastline aerial",
     "dimensions": "1440x1725", "inspection_notes": "Quality 4/5, aerial coast, room for captions at the bottom",
     "lum": 22, "palette_note": "warm gold cliffs, deep ocean - establishes palette"},
    {"id": 3, "section_id": "sec_…", "text": "Steve Jobs once said...",
     "source": "web: unsplash (conceptual alternative)",
     "limitation_note": "Specific person requires licensed content", "inspection_notes": "Device on desk evokes the context"}
  ],
  "visual_strategy": {
    "palette_arc": "warm gold → B&W pause → warm indoor → ocean return",
    "luminance_arc": "22 → 46 → 43 → 42",
    "motifs": ["ocean bookends sections 1 and 4"]
  }
}
```

If the user asked to go step by step, `app_checkpoint {"message": "Pictures are on every section
— have a look before I render.", "project_id": 41}` and follow the answer. Otherwise
`app_show {"project_id": 41}` when done, and render with the `cuco-studio` skill.

## Common mistakes

| Mistake | Fix |
|---|---|
| Choosing without looking | Always `media_frames` (or view) a candidate before accepting it |
| Stock sites for specific people/events | They return toys and fan art — use licensed/official/Commons sources or a conceptual alternative |
| Ignoring the style's media slot | Match the slot's aspect from `style_get`, or the subject gets cropped |
| Ignoring visual continuity | Plan palette and luminance arcs across sections |
| Accepting the first result | Compare 3+ candidates per section |
| Unlicensed images in a client video | Note the source and licence of every pick in the manifest |
