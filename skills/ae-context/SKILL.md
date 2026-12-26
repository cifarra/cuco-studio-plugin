---
name: ae-context
description: Inspect, debug and verify the After Effects project that is open on the user's Mac, through CucoStudio's tools (ae_inspect, ae_repair_expressions, ae_run_jsx) — no terminal, no osascript. Use for ANY After Effects inspection or debugging — what's in the project, layer trees, expression errors (and repairing them), a property's value at time t across layers, which shots use the trinity/palette controls, CucoStudio style-contract validation ("will CucoStudio accept this style?"), how the director built a render project (phrase timeline), and looking at comp frames as images. Triggers — "what's in this AE project", "inspect the aep", "expression errors", "why does this layer…", "value at frame", "validate the style", "check the style contract", "how did the director build it", "show me frames of the comp", "is After Effects connected". Read BEFORE writing any probe ExtendScript.
metadata:
  requires: [ae]
---

# ae-context — look inside After Effects

CucoStudio talks to the After Effects that is running on the user's Mac through its panel. Three
tools cover inspection; you don't write throwaway probe scripts (one style session once produced 21
of them, 13 with the same pasted `find()`, several broken by ExtendScript traps these views already
handle).

| You want to know… | Call |
|---|---|
| Is AE installed / running / connected / busy, what project is open | `app_status` → `after_effects` |
| Snapshot the open project for the views below (do this first; again after every edit) | `ae_inspect {"view": "extract"}` (options: `{"at": 2.0}` read values at t, `{"post": true}` also post-expression values, `{"comps": "^0[1-3]$"}` limit to comps) |
| One-screen summary: kind (style template or render project), trinity, palette hex, shots, fonts, health | `ae_inspect {"view": "overview"}` |
| Layer structure of a comp: parents, mattes, effects, masks, expression/error counts | `ae_inspect {"view": "tree", "options": {"comp": "^01$"}}` (`"all": true` every comp, `"full": true` no "same as X" deltas) |
| Which expressions are broken / disabled? | `ae_inspect {"view": "exprs", "options": {"errors": true}}` |
| Which expression families exist and where they're used; one in full | `ae_inspect {"view": "exprs"}` · `{"view": "exprs", "options": {"show": "E1a2b3"}}` |
| Who references `mainControl` / `FORM` / a layer name? | `ae_inspect {"view": "exprs", "options": {"refs": "mainControl"}}` |
| Which shots actually use FORM/FLOW/PRESSURE, palette 1/2/3, enter/exit? | `ae_inspect {"view": "wiring"}` · one control: `{"view": "wiring", "options": {"control": "PRESSURE", "comp": "^02$"}}` |
| How did the director lay out a render? (per section: timing, fitted size, each phrase as rendered) | `ae_inspect {"view": "phrases"}` (optionally `{"comp": "…"}`) |
| Will CucoStudio accept this style? (the panel's own check + director rules + learned rules) | `ae_inspect {"view": "validate"}` — BLOCK lines must be fixed |
| A purchased template's mechanics: inventory, comp hierarchy, keyframes with easing, full expressions, effect stacks | `ae_inspect {"view": "template"}` |
| Is this ExtendScript ES3-safe before I run it? | `ae_inspect {"view": "lint", "options": {"script": "<source>"}}` |
| Look at it | `ae_inspect {"view": "frames", "options": {"comp": "01", "times": [0.4, 1, 2]}}` → images |
| Fix broken expressions | `ae_repair_expressions {}` (report) → `ae_repair_expressions {"apply": true}` |
| Anything else (a value at t, a one-off question) | `ae_run_jsx {"script": "…"}` — snippets below |

The views (`overview tree exprs wiring validate phrases`) read the latest extraction, not live
AE: re-run `extract` after any change or project switch, or you are reading the past. The first line
of each result names the project it describes; check it's the one you mean, and heed `STALE?`. Scope big projects with
`comp`/`comps` regexes; output that would be huge is summarized.

Property paths in options and snippets use display names or matchNames joined by `/`:
`Transform/Position`, `Masks/Mask 1/Mask Path`, `Effects/lock glint/Center`,
`ADBE Effect Parade/ADBE Fill/ADBE Fill-0002`. Display names depend on AE's UI language; matchNames
never do. Regex options are JavaScript regexes for live calls and Python regexes for the views.

## Safety (built in — don't work around it)

- The tools never launch or activate AE, never save, never purge caches, and suppress dialogs.
- **One AE user at a time.** While CucoStudio renders, AE tools answer `AE_BUSY` at once ("a
  render is using After Effects"). Wait for the render (`job_wait`) and retry. Never try to sneak in.
- `ae_repair_expressions {"apply": true}` changes the project in one undo step and leaves it
  **unsaved** — tell the user, so they can save or undo.
- A long script continues as a job (`job_wait`). A wedged ExtendScript can't be interrupted; only
  quitting AE ends it — tell the user before asking them to do that.
- **Switching projects is not built in.** If you must open another project with `ae_run_jsx`:
  refuse when `app.project.dirty`, wrap it in try/finally, and reopen the original. Never
  `app.project.save()` an untitled project with dialogs suppressed — it silently writes
  `Untitled Project.aep` into the last folder used (this broke a style folder once).
- Never open a CucoStudio render project while a render is running, and never save one.
- AE refuses file or network access from scripts until the user enables *Settings › Scripting &
  Expressions › Allow Scripts to Write Files and Access Network*; the error says so — relay it.

## Writing snippets for `ae_run_jsx`

The value of the script's **last expression** comes back as `result`; errors come back with the
line number. `args` arrive as `CUCO.args`. Return a string (or a plain object/array). Scripts run
in AE's persistent ExtendScript engine, so wrap them in a function or IIFE — top-level `var`s leak
into the next run (a `var ONLY = [...]` from an earlier script once silently filtered a later one).

Self-contained helpers (paste what you need; don't assume any helper library is loaded):
```javascript
(function () {
  function comp(n) { for (var i = 1; i <= app.project.numItems; i++) { var it = app.project.item(i);
      if (it instanceof CompItem && it.name === n) return it; } throw new Error("no comp '" + n + "'"); }
  function layers(c, rx) { var r = rx ? new RegExp(rx) : null, out = [];
      for (var i = 1; i <= c.numLayers; i++) if (!r || r.test(c.layer(i).name)) out.push(c.layer(i)); return out; }
  function prop(L, path) { var p = L, s = path.split("/");
      for (var i = 0; i < s.length; i++) { p = p.property(s[i]); if (!p) throw new Error("no '" + s[i] + "' in " + path); } return p; }
  function fmt(v) { if (v instanceof Array) { var a = []; for (var i = 0; i < v.length; i++) a.push(Math.round(v[i] * 1000) / 1000);
      return "[" + a.join(", ") + "]"; } return typeof v === "number" ? String(Math.round(v * 1000) / 1000) : String(v); }

  // value of a property at several times, across layers (post-expression; pass true for pre-expression)
  var c = comp("01"), T = [0, 0.5, 2], rows = [];
  var ls = layers(c, "^band");
  for (var i = 0; i < ls.length; i++) {
    var p = prop(ls[i], "ADBE Transform Group/ADBE Position"), row = ls[i].index + " " + ls[i].name + ":";
    for (var k = 0; k < T.length; k++) row += "  t" + T[k] + "=" + fmt(p.valueAtTime(T[k], false));
    if (p.expression !== "" && p.expressionError) row += "  EXPR ERROR: " + p.expressionError;
    rows.push(row);
  }
  return rows.join("\n");
})();
```
(`ae_run_jsx` returns the IIFE's value. If your build rejects a top-level IIFE return, end the
script with the expression instead: `var out = (function(){ … })(); out;`.)

**ES3 only.** No `let/const`, arrows, template literals, `forEach/map/filter` on arrays, or native
`JSON` (build strings, or return plain objects). Check unfamiliar code with
`ae_inspect {"view": "lint", …}` first. Traps:
- **Nested ternaries mis-evaluate** (`a ? b : c ? d : e` returned the wrong branch). Use `if` chains.
- Concatenating host arrays into strings throws "invalid numeric result" — format numbers first
  (`fmt` above).
- A large single `File.write()` can land 0 bytes. Write in slices, and set `file.encoding` before
  `open`.
- `expressionError` is filled only after the expression has evaluated: read the value at a time
  first (`valueAtTime`), then the error.
- AE's `seedRandom`/`random()` in expressions is salted per layer — the same seed gives different
  values on different layers. Shared geometry needs a hash.
- Source Text read back is the expression-transformed text; the raw text is unrecoverable while the
  expression is on.
- Non-ASCII literals in a `.jsx` file are mis-decoded (™ became "â„¢"): write `™` escapes.

## Longer scripts: workspaces

For multi-step builds, write the script into a workspace and run it from there:
```json
workspace_open {"name": "probe-steel"}
workspace_file {"name": "probe-steel", "action": "write", "path": "check.jsx", "content": "…"}
ae_run_jsx     {"workspace": "probe-steel", "file": "check.jsx", "args": {"comp": "01"}}
```
`workspace_open` returns the folder's absolute `path`, so scripts can write outputs (PNG frames,
renders) there; `workspace_file {"action": "list"}` shows them.

## What the extraction holds

See [SCHEMA.md](SCHEMA.md) (`aectx/2`): items, layers (ids, parent/matte refs by name, effects,
masks, markers) and one record per touched property — value at `meta.at`, keyframes WITH values,
expression, `xOn:false` when disabled, `xErr` when broken — plus the CucoStudio naming conventions
for style templates and director-built render projects.
