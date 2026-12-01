# FILA20 — "Fila 20" (vertical: stories, reels, TikTok)

## Brief (context)

**Who.** A Cuban production company in New York. The name is the 20th row ("fila") of
the Cuban Cinematheque, where the founders met as teenage cinephiles. They make
festival shorts (Venice, Sundance, Clermont-Ferrand) and commercials (Kodak, Louis
Vuitton, MoMA). Their thread: personal stories with timeless, universal resonance.

**Register.** Cinephile, quiet, intimate. Their films are naturalistic, warm and close,
mostly long takes. Their Instagram is film stills and title cards on black. The tempo
belongs to a cinema, not a feed: things cue on, hold, and cut.

**Identity (kept exactly).**
- **Logo:** "F I L A" in widely spaced heavy capitals, and "20" inside a ring. It's traced
  to vector (`logo/logo.json`); the ring is an exact stroke (r 420.6, stroke 52.7 in
  logo units).
- **Type:** the logo is set in Avenir Next Bold (matched by specimen), and the site uses
  Proxima Nova. Avenir Next is a macOS system font, so the style travels.
  - Bold, caps, wide tracking: the logo's gesture, for titles.
  - Demi Bold, sentence case: the subtitle voice (their films are subtitled).
- **Colour:** black on white. The site's blue is a nav link (interface), not identity.

| Slot | Hex | Role |
|---|---|---|
| 1 Black | `#121212` | the dark (auditorium, masking); type on the lit screen |
| 2 White | `#FFFFFF` | projected light: the screen, type, the logo |
| 3 Silver | `#B1A798` | warm grey from their stills: the leader sweep, credits not being spoken |

**Finish.** Film grain over everything: a monochrome Noise at 7% on a top adjustment layer
in every shot (requested by the client after the first pass).

**No content.** Logo only (no website, numbers or names). Footage: none. Media is the
story's.

## System (design)

**World.** The screen, seen from row 20. Black is the auditorium and its masking; white
is projected light. Everything projected (type, photos) weaves very slightly in the gate
and flickers with the lamp. The masking and the logo stay rock steady.

**Three mechanics.**
- **Masking (signature).** Four black curtains over a projected field, driven like a
  theatre's masking motor. It runs at one constant speed (px/frame, set by FLOW), with short
  ramps and a limit-switch stop. When PRESSURE drives it hard, the drapes swing after the
  stop. It re-frames the white screen to each phrase, opens to a 16:9 still, a 4:5 screen
  or the full frame, and carries every transition.
- **Cue.** Type cues on and off hard, the way titles and subtitles do. There are no
  fades, rises or reveals. Long text rolls like end credits: a continuous column, with
  the phrase being spoken white and centred and the others silver.
- **Ring.** The logo's ring:
  - as a leader sweep that draws the ring in the brand shot
  - as the phrase timer in the leader shot (the sweep follows the phrase)
  - as the changeover cue mark: two blinks top-right before every cut

**Transitions: the changeover.** Every shot opens out of a scope band (1080×452, centred)
and closes back into it at motor speed. The cue blinks twice and the masking starts to close
as the second blink ends, so the cue causes the move. The cut lands on the band, and the next
shot opens out of the same band: a match cut on the masking, taken in motion. Any shot can
follow any other.

**Persistent logo.** It's small, white and top-centre in every shot at the same spot,
with no entrance, so it reads as one logo across cuts. A director rule forces this:
template layers in mainComp sit under the shots. It's left out of the brand shot, where
the logo is the hero.

**Empty sections → brand shot.** Shot 07 has no text capacity and no frame. That makes it
the caster's "empty-compatible" shot, so every section with neither text nor media gets
the full brand shot. If a text section ever lands there (casting pressure 100), its text
shows under the logo.

**Motion (fundamentals; see the skill's animation-reference).**
- **Curves follow the object**, kept as keyframes on mainControl so a designer reshapes them
  in the Graph Editor:
  - "curve masking" (20/20 influence): a motor, near-linear with short ramps
  - "curve dolly" (50/50): the camera
  - Linear: the credits roll, the leader arm and the push-in on stills.
  - Hold: subtitles, cue dots and the logo letters.
- **Duration grows with distance.** Masking moves take distance ÷ motor speed, clamped to
  6–30 f: a re-fit runs about 6 f, a full-frame opening about 24 f.
- **Staging, one thing at a time.** The masking stops; then the type cues on; then the leader
  arm draws the ring (15°/frame, the real leader's speed); then the "20" lands; then the
  camera dollies.
- **Subtitles (Netflix/BBC).**
  - Cue on with the voice, hard.
  - A 2-frame gap between subtitles, and off 2 frames before a cut.
  - Never break between an article and its noun.
  - Festival subtitles (04, 06) come from their own projector: they sit over the masking,
    steady and unweaving. Burned-in subtitles (05) weave with the image.
- **The credits roll never changes speed.** It moves a whole number of px per frame (3–8),
  fitted to the voice, with no blur.
- **Motion blur.** A 180° shutter (phase −90) on everything that travels: the curtains.

**Trinity.**
- FORM: masking geometry: the lit screen's minimum aspect (1.2 → 2.2), the scope band's
  final ratio (1.85 → 2.75), and title tracking (logo-wide at high FORM).
- FLOW: the masking motor's speed (20 → 44 px/f), the dolly and push-in amounts, the default
  roll speed.
- PRESSURE: projector entropy: gate weave amplitude, lamp flicker, and the drapes swinging
  after each stop.

**Canvas.** 1080×1920 at **24 fps**. Text stays in y 380–1560 (clear of the stories/TikTok
UI); the logo sits at y 300.

## Don't-repeat check (vs the examples table)

| Signature already used | Fila 20 |
|---|---|
| serif lines rising out of baseline windows (HCD) | sans titles and subtitles that cue on hard; a credits roll |
| text block bottom-left under a photo window (HCD) | centred subtitles burned into or under the image |
| lockup top-left; giant tone-on-tone mark (HCD) | small logo top-centre; the big logo only in the brand shot, black on white |
| strips pulled in and ripped off; taped prints (SALF Cinta) | masking that resizes the projected screen |
| hard cuts with everything in place (SALF Cinta) | a changeover: the masking closes to a scope band, cut, opens out of it |
| thin caps on black, light sweeps (steel) | bold tracked caps on a lit white screen |
| giant letters, per-letter stacking (letterpile) | none |

## Shots

| Shot | Kind | Composition |
|---|---|---|
| 01 Pantalla | text, short (~22c) | black; a white screen fitted to the phrase; black tracked caps |
| 02 Créditos | text, long (~100c) | black; a dark projected window; the text rolls like end credits |
| 03 Líder | text, medium (~48c) | black; the logo's ring, large; the sweep follows the phrase |
| 04 Scope | text + media (16:9) | the masking opens from scope to the 16:9 still; festival subtitles below |
| 05 Académico | text + media (4:5) | a 4:5 screen with margins; subtitles burned in |
| 06 Completo | media-only (9:16) | the scope band opens to the full frame (the longest motor run) |
| 07 Marca | empty | white; the logo cues on letter by letter, the ring draws with a leader sweep, then a slow dolly |
