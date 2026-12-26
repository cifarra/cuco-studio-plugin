# Brand extraction — method notes and the in-page probe

Condensed from a deep-research pass (2026-07-10, adversarially verified,
sources checked against shipped code where possible). Backs the method in
SKILL.md Step 1a. Read when a palette or a font comes out wrong, and before running
the probe below in your host's browser tool.

## Why code-only extraction fails (verified against the tools themselves)

- Chrome CSS Overview, CSS Stats, Project Wallace `css-design-tokens` all
  count **stylesheet/element occurrences** — no pixel sampling, no area
  weighting, no eyes on raster hero imagery. A real stylesheet yields a
  noisy 100–140+ unique-color superset of the true palette (duplicate blues
  in different formats, off-brand grays, opacity hacks).
- "Design-system reverse-engineering" CLIs (extract-design-system/dembrandt)
  assign primary/secondary/accent by **name-matching JSON keys**
  (`colors.primary`, `colors.brand`…), not by analysis, and reduce type to
  family strings with no @font-face resolution.
- Consequence (hit on the Hermes build): dominance inversion — the accent
  appears in many rules, the field color once. Dominance is an AREA
  question; only rendered pixels answer it.

## The layered recipe that works

1. **Rendered-pixel pass** — a FULL-page screenshot (not just the viewport), looked at, and
   ranked by pixel share (median-cut quantization when you can compute it; your eye when you
   can't). This is what Site Palette does in production.
2. **Computed-style pass** — the probe below, one function run in the page:
   per-color **visible area** accumulation, plus computed styles per typographic
   role (family / size / weight / letter-spacing / line-height / casing).
   Resolved values, cheap, structured.
3. **Font-truth pass** — read `@font-face` rules for the REAL family + file
   URLs; never trust the `font-family` fallback stack (Fonts Ninja's "Fonts
   DNA" exists precisely because CSS declarations misidentify). If family
   names look subset/obfuscated (licensed fonts often are), the woff2's name
   table holds the true typeface — or identify it by eye from a specimen.
4. **Vision pass** — LOOK at the screenshots and the imagery. Production hybrid tools
   (Fudge/FontOfWeb) pair programmatic extraction with vision judgment because
   feel/density/contrast/dominance aren't derivable from values alone. Your visual
   judgment arbitrates all numeric output.

## Refinements worth applying

- **Think in Oklab** for dedup/clustering/derivation, not raw RGB or CIELAB
  (Lab drifts blue hues toward purple — directly relevant to blue brands;
  Oklab's L/C/h are orthogonal, so you can build tints/shades ramps or
  desaturate without hue shift). Cluster the noisy candidates into
  the 3-color system by perceptual distance.
- **Accent ≠ area rank.** Pure area ranking always puts the field first and
  can bury the accent below neutral grays. Pick the accent by SALIENCE:
  high-chroma color on interactive/CTA elements, above-the-fold usage,
  contrast against its surroundings — then confirm by eye.
- **Full-page capture**: viewport-only area-weighting (Site Palette's known
  gap) misses everything below the fold and background-image/gradient
  colors; the pixel pass covers what the CSS pass can't see (hero art).
- **Weight matters as much as family**: a 300-weight display face reads as a
  different brand than the same family at 700. Substitute selection must
  match anatomy class (Didone / transitional / grotesque / geometric /
  humanist / slab / mono) AND weight AND casing/tracking usage.

## Imagery pass

Palette and type say little about how a brand's pictures are MADE, and that is the
richest input for a video world. Scroll the page once (lazy images load), then rank every
`<img>` (currentSrc), CSS `background-image`, `<video>` poster/src and og:image by rendered
area, plus the inline `<svg>` marks (header/nav first). Bring the top ones into the style's
test story with `media_import {"url": …}` and look at them with `media_frames` on the returned
`absolute_path`. Next/Vercel optimizer URLs (`/_next/image?url=…`) wrap the real file in
`url=`. On the dental-clinic site this surfaced warm studio portraits, milled ceramic crowns
and panoramic X-rays: three far stronger world sources than the site's navy hero, which the
first style had copied.

## The in-page probe

Run this in the page with your host's browser tool (after scrolling to the bottom and back once).
It returns JSON: `fontFaces`, `roles`, `ctaColors`, `areaColors`, `images` (ranked by area) and
`svgs` (inline marks, markup truncated).

```javascript
(() => {
  const out = {fontFaces: [], roles: {}, ctaColors: {}, areaColors: {}, images: [], svgs: []};
  const abs = u => { try { return new URL(u, location.href).href; } catch (e) { return null; } };
  const area = el => { const r = el.getBoundingClientRect(); return Math.round(Math.max(0, r.width) * Math.max(0, r.height)); };
  const clear = c => !c || c === 'rgba(0, 0, 0, 0)' || c === 'transparent';
  for (const sheet of document.styleSheets) {               // @font-face: the REAL names + files
    let rules; try { rules = sheet.cssRules; } catch (e) { continue; }
    for (const r of rules || []) if (r instanceof CSSFontFaceRule) out.fontFaces.push({
      family: r.style.getPropertyValue('font-family'), src: r.style.getPropertyValue('src').slice(0, 200),
      weight: r.style.getPropertyValue('font-weight'), style: r.style.getPropertyValue('font-style')});
  }
  const role = (el, name) => { if (!el) return; const cs = getComputedStyle(el); out.roles[name] = {
      text: (el.textContent || '').trim().slice(0, 60), fontFamily: cs.fontFamily, fontSize: cs.fontSize,
      fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight,
      textTransform: cs.textTransform, color: cs.color}; };
  const all = [...document.querySelectorAll('*')];
  role(document.querySelector('h1') || all.find(e => parseFloat(getComputedStyle(e).fontSize) > 60 && e.textContent.trim()), 'display');
  role(document.querySelector('p'), 'body');
  role(document.querySelector('nav a, header a'), 'nav');
  role([...document.querySelectorAll('span,div,p,a')].find(e => parseFloat(getComputedStyle(e).fontSize) < 15 && e.textContent.trim().length > 5), 'label');
  for (const el of document.querySelectorAll('a,button,[role="button"],input[type="submit"]')) {   // accent by salience
    const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.backgroundColor, cs.color, cs.borderColor]) if (!clear(c)) out.ctaColors[c] = (out.ctaColors[c] || 0) + 1;
  }
  for (const el of all) {                                     // what actually covers space
    const cs = getComputedStyle(el), a = area(el);
    if (!clear(cs.backgroundColor) && a >= 900) out.areaColors[cs.backgroundColor] = (out.areaColors[cs.backgroundColor] || 0) + a;
    const bg = cs.backgroundImage;
    if (bg && bg !== 'none') for (const m of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g))
      if (!m[1].startsWith('data:')) out.images.push({kind: 'background', url: abs(m[1]), area: a});
  }
  for (const img of document.querySelectorAll('img')) { const s = img.currentSrc || img.src;
    if (s && !s.startsWith('data:')) out.images.push({kind: 'img', url: abs(s), area: area(img), alt: (img.alt || '').slice(0, 80)}); }
  for (const v of document.querySelectorAll('video')) if (v.poster) out.images.push({kind: 'video-poster', url: abs(v.poster), area: area(v)});
  const og = document.querySelector('meta[property="og:image"], meta[name="og:image"]');
  if (og && og.content) out.images.push({kind: 'og-image', url: abs(og.content), area: 0});
  const top = (o, n) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n));
  out.ctaColors = top(out.ctaColors, 8); out.areaColors = top(out.areaColors, 10);
  const seen = {}; out.images = out.images.sort((a, b) => b.area - a.area).filter(i => i.url && !seen[i.url] && (seen[i.url] = 1)).slice(0, 16);
  out.svgs = [...document.querySelectorAll('svg')].map(s => ({a: area(s), head: !!s.closest('header, nav'), m: s.outerHTML}))
    .filter(o => o.a >= 400).sort((x, y) => (y.head - x.head) || (y.a - x.a)).slice(0, 6)
    .map(o => ({area: o.a, inHeader: o.head, markup: o.m.slice(0, 4000)}));
  return JSON.stringify(out);
})()
```

A page title like "Attention Required", "Just a moment" or "Access denied" is a bot wall: use the
Wayback snapshot (SKILL.md 1a).

## Key sources

- Oklab: bottosson.github.io/posts/oklab/
- Site Palette (screenshot quantization + area-weighted visible CSS): palette.site
- Quantizers: github.com/lokesh/color-thief, colorcube-js, vibrant.js
- Occurrence-counting paradigm: developer.chrome.com/docs/devtools/css-overview,
  projectwallace.com (css-analyzer, css-design-tokens)
- Font-file truth: fonts.ninja/tools
- Hybrid capture→tokens→vision: design.withfudge.com (ex-FontOfWeb)
