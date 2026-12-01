# Orangedot review ledger

Style 85, `~/style-dev/orangedot`. Each round has four parts: the trigger, the measurement
that explains it, the change, and the measurement after. A/B pairs use the same storyboard
(`e2e-storyboard.json`, project 190, 7 sections, muted) at the app's default trinity.

## Round 0 (2026-12-01): build, before any user feedback

**Trigger.** "make a style for cuco inspired by this image" (the Nuclear Garden sticker sheet).

### 0a. Die-cut shape
- **Measured.** First cut (Minimax dilate+close, blur = 0.7·R, threshold 0.47–0.53) came out
  blocky: square steps from Minimax's square kernel, square word buds.
- **Change.** Smaller dilation (0.45·R + C), blur 1.5·R, threshold 0.26–0.32 (`frames/tune-grid.png`
  shows four variants side by side).
- **After.** Rounded corners; bumps that hug petals and braille cells, as in the reference.

### 0b. Holes inside the sticker
- **Measured.** Orange holes where elements are far apart: between flowers and text, and
  between letter-spaced wide caps.
- **Change.** A vinyl-coloured "body" rect inside the lockup. It's invisible on the vinyl, but
  the die-cut sees it.
- **After.** Solid stickers.

### 0c. Render cost
- **Measured.** 300 ms/frame cold (`bench.jsx` after `app.purge`; un-purged runs read 54 ms
  from cache).
  - Toggling the parts: motion blur off, 339; the two cut copies off, 110.
  - Disabling the cut effects themselves: still 258.
  - So the cost was rendering the collapsed text comp three times, once per copy.
- **Change.** The slot copies are not collapsed. The text comp is full-frame at identity, so
  the nested comp renders once and the three copies share it.
- **After.** 100–125 ms/frame cold across shots.

### 0d. First E2E (arrangement 957)
- **Measured** (`scope/957/timeline.png`, `frames/e2e957`).
  - Real phrases are about 1 s and 1–3 words. Per-phrase layout and size made the sticker
    jump every second.
  - Satellites and the braille row floated free while the body shrank between phrases.
  - Shot 02 was never cast: its 11-character sample was shorter than "Fresh ideas." (12).
- **Change.**
  - Flowers, strips and panels sit on the section's envelope (every phrase in the
    section). Each phrase still fills the text zone at its own size.
  - The body grows line by line as words print and retracts with them.
  - Braille embosses only once the body is there, after the phrase's last word.
  - Satellites divide off after the first phrase and anchor to the revealed bottom.
  - Samples: 02 is 15 chars, 03 is 26.
- **After (arrangement 964; A/B `ab-v1-final.mp4`, `scope/timeline-v1-final.png`).**
  - Every section keeps one sticker that grows with the voice.
  - Every cut pinches to the seed on both slit-scans.
  - All 7 shots were cast across arrangements 958–964. The caster varies per arrangement.
  - The scope flags a one-frame speed kink at glide starts and a hard stop when the braille
    clears: open polish items.

**Not verified.** A voiced render. The local TTS returned −91 dB (arrangement 960, silent),
so every E2E so far ran with the director's synthetic word timing.
