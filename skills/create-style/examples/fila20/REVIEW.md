# FILA20 review ledger

Each round has four parts: the user's words, the measurement that explains them, the
change, and the measurement after. A/B pairs use the same storyboard (`e2e-storyboard.json`,
project 188) at FORM 50, FLOW 50, PRESSURE 0.

## Round 1 (2026-11-19): grain

**User.** "i like it as first approach but it needs some noise/grain use noise and set it
monochrome and 7% adjustment layer over all"

**Measured.** A mainComp adjustment layer would grade nothing, because template layers sit
under the shots.

**Change.** A grain adjustment layer at the top of every shot: monochrome Noise at 7%.

**After.** Arrangement 950. Grain is visible on the logo and on the fields.

## Round 2 (2026-11-26): motion from fundamentals

**User.** "go back to the basics of how … animation works in motion design … the best way to
create transitions … to time out the graphic curve … how keyframes really work … this style
needs to be more thought out … improve the way you're consuming the work … this feedback
loop within the system"

**Measured (v1, arrangement 950).** Measured with a motion scope (frame-to-frame energy plus y-t / x-t slit-scans of the whole
video). Stills had hidden all of it.
- Motion energy is flat between cut spikes: hold, cut, hold. Three still stretches longer
  than 1.5 s, at 18.2 s, 23.7 s and 29.3 s.
- Cuts are hard, with no shared state. Every shot starts in its own masking state.
- The 02 credits roll changes speed mid-section: the y-t slit bends at about 7.3 s. A real
  roll never changes speed.
- 06's opening peaks at 96 px/f with no motion blur, so it strobes.
- Easing lives as maths inside expressions (`mech`, cubic in-out), invisible to a designer.
- 01 re-fits the screen with a slow-start curve, so the screen lags the new subtitle.

**Research.** The sourced digest is in the skill's animation-reference.md. Masking motors
run at constant speed with short ramps and a limit-switch stop. Credits move a whole number
of px per frame and are never blurred. Subtitles get a 2 f gap and end 2 f before a cut.
Cue dots last 4 f. The leader arm turns 15°/f.

**Change (v2, style 84).**
- **One masking rig.** Four curtains moved by Position, with a 180° shutter, over a projected
  field. Each shot declares only `REST(t)`.
- **One transition.** The masking closes at motor speed into a 1080×452 scope band; the cut
  lands on it; the next shot opens out of it. The second cue blink triggers the close.
- **Curves as keyframes** on mainControl: "curve masking" (20/20) and "curve dolly" (50/50).
- **Duration from distance.** Distance ÷ motor speed (FLOW: 20 → 44 px/f), clamped to 6–30 f.
- **Staging.** In 07 the masking stops, then the letters cue 2 f apart, then the arm draws
  the ring in 24 f, then the "20" lands, then the dolly runs.
- **Subtitle discipline.** Festival subtitles sit over the masking, steady. 03's leader
  alternates tones per phrase, so each new sweep paints over the last instead of jumping
  back to empty.
- **The credits roll** runs at a constant 3–8 whole px/f fitted to the voice, with fixed
  per-phrase lines and no blur.
- **PRESSURE** now also makes the drapes swing after each stop, with an eased onset.

**After (v2, arrangement 952).**
- Every cut is flanked by masking moves:
  - full frame: 18–21 f cruising at about 40 px/f
  - re-fits and small openings: 5–9 f
- The 07 exit measured per frame (edge tracking): 12, 30, 32 … 40, 40, 40 … 30, 21, 13, 4
  px/f, a motor profile with 4 f ramps.
- The credits roll's y-t lines are straight.
- Trinity (AE curves on the 07 curtain):

| Setting | Masking move |
|---|---|
| FLOW 40, PRESSURE 25 | 26 f |
| FLOW 0, PRESSURE 100 | 36 f, with a visible drape swing |
| FLOW 100, PRESSURE 0 | 18 f at 55 px/f, clean stop |

- Still flagged as still: the 03 timer, the 04 hold and the 07 dolly, which move below the
  energy floor (slow by design).
- Side by side: the two versions' frames at the same times, plus their scope timelines.

**Checks added.**
- The motion scope (video energy, strip across a cut, edge tracking, AE speed curves).
- Step 4 item 1a in the skill.
- animation-reference.md "Timing and easing (the fundamentals)".
- SKILL.md 2b: "the curve follows the object", and "transitions are one system", now with
  a shared state.
