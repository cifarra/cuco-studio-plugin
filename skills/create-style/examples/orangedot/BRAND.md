# Orangedot: a style from one style frame

## Brief (context)

**Source.** One style frame (`assets/images/styleframe.png`, 1362×1694): "Nuclear Garden ·
Creative Division", a sheet of type explorations by a third-party designer. Three sticker
lockups on a red-orange poster. There's no brand and no copy to keep, and the credits and
names on the sheet are not ours. The frame is the whole brief: what it's made of and how it's
built.

**Image language.**
- **Die-cut vinyl stickers.** Each lockup sits on one light-grey sticker whose silhouette is
  an *offset of its own contents*, with rounded corners and a thin black outline (about 0.5% of
  the sticker's width). The cut hugs every element: around the braille row it turns into a
  string of bumps, one per dot cluster. Small satellites (open-centre asterisks in round
  stickers) are fused to the main sticker by short gooey necks.
- **Flat print.** One black ink on grey vinyl: no gradients, light or texture. The one
  inversion is a black panel with grey flowers knocked out, cropped by the panel's edge.
- **Heavy condensed grotesk** in sentence case, set tight, in two or three lines (Helvetica
  Neue Condensed Black matched it best of six installed candidates in a rendered specimen).
  **Wide extended caps** sit under it, force-spread to the block's width ("CREATIVE      DIVISION").
- **Marks.** A blobby six-petal flower (teardrop petals, one horizontal pair), with two
  fused side by side. An open-centre asterisk ✲. A tab of three small asterisks. ™ and ©.
  A row of braille.
- **Mood.** Y2K sticker-bomb meets type specimen: playful, mutant ("nuclear garden"),
  confident and loud, legible from across a street.

**Palette (from pixels).**

| Slot | Hex | Share | Role |
|---|---|---|---|
| 1 Field | `#CC422A` red-orange | 67% | the wall the stickers are slapped on |
| 2 Vinyl | `#E4E4E4` light grey | 15% | the sticker material |
| 3 Ink | `#121212` black | 6% | type, marks, the outline |

**Type.**
- Heavy: `HelveticaNeue-CondensedBlack` (cap height 0.714 em, x-height 0.541 em).
- Wide: `Syncopate-Bold`, all caps (cap height 0.671 em).
- Braille: `AppleBraille` (6-dot cells; dots fill 0.06–0.66 em, advance 0.684 em).

## World (design)

**Material + process.** A sticker that grows. The vinyl is cut live around whatever ink is
printed on it, so the sticker's silhouette is the offset of its contents, recomputed every
frame. When a word is printed, the vinyl swells around it. When two inks come close, their
vinyl fuses with a gooey neck. When they pull apart, the neck pinches off: cell division,
the reference's own "CREATIVE DIVISION" taken literally.

**Empty frame.** The orange wall with a few tiny vinyl asterisks planted near its edges (one
more each section, so the garden grows across the video) and one vinyl dot at the centre
carrying a black flower: the seed every shot grows from and returns to.

**Signature verb: DIVIDE.**
- A shot opens when the seed divides: its stickers bud out of the centre dot with mass (an
  overshoot), the vinyl stretching between them before the necks pinch off.
- A shot closes when everything fuses back: the stickers accelerate into the centre, the
  vinyl merges into one blob, and the cut lands on the seed. Every cut is a match cut on the
  seed, and any shot can follow any other.
- Inside a shot, words bud with the voice: each word grows out of a vinyl dot on its own
  spoken marker, and the sticker swells around it. At the end of a phrase the words retract
  into the sticker in reverse order, and the next phrase buds.

**Two smaller mechanics (punctuation, not the signature).**
- **Emboss.** A braille embosser runs along the row at constant speed (a machine: linear,
  hold keys per cell). It spells the phrase being spoken, so the dots and the bumps of the cut
  grow cell by cell.
- **Ratchet.** Flowers turn 60° on each phrase start with a damped settle; their 6-fold
  symmetry means they rest in the same pose. The asterisks click 45° on hold keys.

**Type in the world.** Ink printed on vinyl, and the type IS the die. Its silhouette defines
the sticker's shape, so type isn't floating over anything: it's what the sticker is made
of.

**Palette use.** Orange is the wall; vinyl is every sticker; ink prints type, marks and the
outline. The one inversion (black panel, vinyl flowers) frames the media. No accent beyond
the three: the reference has none.

**Media becomes material.** Photos are printed on the sticker: a one-ink screen print. The
photo is flattened to ink on vinyl with the orange as a third tone, inside a black panel
with vinyl flowers knocked out at its edges. A media-only section becomes a sticker cut in
the shape of a giant flower.

**Trinity.**
- FORM (structural ↔ abstract): the die-cut. At low FORM it's a tight offset that follows
  every word and dot. At high FORM it's a gooey blob: wider margin, more blur, words fused
  into one rounded mass, satellites joined by thick necks. It also sets the coarseness of
  the photo print.
- FLOW (static ↔ kinetic): how alive the garden is. At low FLOW flowers only ratchet; at
  high FLOW they spin. It also sets the bud's bounce, the embosser speed, and the sticker's
  slow breathing on the wall.
- PRESSURE (low ↔ high entropy): misregistration between the ink and the cut, the tilt of a
  hand-slapped sticker, and how many satellites scatter off it.

**Canvas.** 1080×1920 at 30 fps.

## Don't-repeat check (vs the examples table)

| Signature already used | Orangedot |
|---|---|
| serif lines rising out of baseline windows (HCD) | condensed grotesk words budding out of vinyl dots |
| text block bottom-left under a photo window (HCD) | centred lockups; the photo printed inside a black panel on the sticker |
| lockup top-left, giant tone-on-tone mark (HCD) | none |
| strips pulled in and ripped off, hard cuts (SALF Cinta) | stickers divide out of a seed and fuse back into it |
| masking that re-frames a screen, a scope band (FILA20) | the shared state is a seed dot, and the sticker's own silhouette re-forms |
| giant letters stacked on a pile (letterpile) | none; the die-cut backing technique is reused, not the look |
| thin caps on black, light sweeps (steel) | none |

## System (as built)

**Where things live.**
- The whole sticker lives in each shot's `{shot}-text` comp: type, flowers, braille, marks, the
  photo's black panel and the seed. The comp is 1080×1920 and shares the shot's space.
- The shot holds three copies of that slot, none collapsed, so the comp renders once per frame:
  1. **cut outline**: Minimax dilate (0.45·R + C), Minimax close (C), blur 1.5·R, an alpha
     threshold at 0.26–0.32, a +5 px outline, filled with ink
  2. **cut vinyl**: the same chain, filled with vinyl
  3. **ink**: the print, offset by PRESSURE (misregistration)

  R = 22 + 26·FORM and C = 8 + 52·FORM.
- Media sits on top in the shot, on a rig that mirrors the text comp's, behind a window matte.
  The photo is printed in three inks: Median, B&W, Auto Levels, Posterize 3, CC Toner.

**Layout and type.**
- **Typeset brain.** A guide text layer computes the layout once per frame as JSON. Its
  default text is a complete JSON, so no consumer is disabled at build time.
- **Section envelope.** textBlock reads its own pre-expression keys
  (`thisProperty.valueAtTime`) at every phrase start in the section. Each phrase fills the
  zone at its own size, set from exact advance widths (fontTools).
- **What holds still.** Flowers, strips and panels anchor to the envelope of all the phrases,
  so they hold still across the section.
- **What follows the phrase.** The vinyl body grows line by line as words print. The braille
  and the bottom satellites follow it, and everything glides 0.34 s between phrases.

**Timing.**
- Curves are keyframes on mainControl: arrive, divide (overshoot), fuse (into the cut at
  speed), glide.
- Divide runs 0.5 s from the enter key. Fuse ends exactly at the exit key.
- Words bud over 0.26 s on their markers and retract in the last 0.14 s of the phrase.

**Wall.** 14 vinyl asterisks are planted near the edges, 4 + section index of them visible.
The newest pops in at the section start.

**Cost.** 100–125 ms/frame cold.

## Shots

| Shot | Kind | Composition |
|---|---|---|
| 01 Badge | text (~40c) | heavy block left, two fused flowers to the right of its last line, ™, a ✲✲✲ tab, braille row below; one sticker |
| 02 Bloom | text, short (~15c) | two big flowers in a top lobe, ✲ satellites, one heavy line centred, braille, a dangling satellite |
| 03 Label | text (~26c) | wide caps, one word a line, each spread to the same width; a black panel above with vinyl flowers on a conveyor |
| 04 Panel | text + media (4:5) | the photo printed in a black panel sticker with knocked-out flowers; the text sticker slapped over its lower edge |
| 05 Wall | text + media (9:16) | the photo pasted full-bleed as a printed poster; the text sticker slapped on it |
| 06 Cutout | media only (1:1) | the photo die-cut as a giant flower sticker, satellites around |
| 07 Seed | empty | the garden: three flowers and satellites on one sticker |
