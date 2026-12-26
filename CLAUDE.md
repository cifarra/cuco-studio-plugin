# cuco-studio

The CucoStudio agent skills. **This repo is the source of truth** for them. The CucoStudio app's
MCP connector (Settings › Agents → Connect) serves `skills/` to agents — natively as
`skill://cuco/<skill>/<file>` where the host supports the MCP Skills extension, otherwise through
the `skill_read` tool — and bundles a copy at build time. The Claude Code plugin install
(`.claude-plugin/`) still works, but the connector is the primary path.

## Skills

| Skill | What it does |
|---|---|
| `cuco-studio` | Videos through the tools: story → media → render → check → show; safe edits of existing stories; explainer media |
| `create-style` | Create a style (motion design system for video comms) from a URL / images / prompt / AE template: brand context → a graphic world → built in AE → `style_add` + E2E render; tested AE technique library + lab |
| `ae-context` | Inspect and verify the open After Effects project (`ae_inspect`, `ae_repair_expressions`, `ae_run_jsx`) |
| `ae-shape-animation` | After Effects shape-layer animation craft via ExtendScript |
| `shot-edits` | Micro social edits from filmed shots |
| `source-visuals` | Per-section visuals (web vs local library), inspected and attached |
| `splice-music` | Music beds from Splice packs, built in AE |

## Rules for editing skills

- **Tools only.** A skill never tells the agent to run a script or a CLI (`cuco`, `osascript`,
  `ffmpeg`, `python`, `node`, `curl`), `cp` files, or write into CucoStudio's folders: many hosts
  have no shell on the user's Mac. Show the MCP tool calls with their JSON args instead. Things the
  tools can't do yet are said plainly ("not available yet"), never promised.
- **Tool names.** Backtick only real tool names (see the app's tool catalog). A planned tool may be
  named only if it is listed in that skill's `metadata.optional_tools`, and the skill must describe
  the fallback.
- **Frontmatter:** `name` = the folder name; a trigger-rich `description` (hosts decide when to load
  a skill from it); `metadata: {requires: [ae…], optional_tools: […]}` where relevant.
- **External tools** (ElevenLabs, image vaults, ComfyUI, Blender, …) are not part of the
  distribution: mention them only as "if your host has such a tool". References between the 7
  skills are fine.
- **No personal paths** (`/Users/<name>/…`, private working folders). Use `app_status().styles_home`,
  workspaces (`workspace_open`) and placeholders.
- **Budget, as served:** ≤ 400 KB per skill and ≤ 100 KB per file. The server walks a skill's files
  in sorted path order and silently skips whatever doesn't fit, and it serves `.py`/`.sh`/`.mjs`
  too — so executables and big example sources live in `extras/`, not under `skills/`. Check
  before committing: `find skills/<name> -type f -not -path '*/__pycache__/*' | xargs wc -c`.
- Link files inside a skill with relative paths (`[ae.md](./ae.md)`); `${CLAUDE_SKILL_DIR}` is not
  available to connector hosts.
- Example `.jsx` builders take their inputs from `CUCO.args` (what `ae_run_jsx` passes) and return a
  summary string as their last expression; they save `.aep`s only into `args.style_dir`.
- Bump `version` in `.claude-plugin/plugin.json` **and** `marketplace.json` when releasing.

## Local dev (author's machine)

Point the app at this checkout to iterate without rebuilding: Settings › Agents › skills folder,
or `CUCO_SKILLS_DIR=<repo>/skills`. In a dev build, a sibling `cuco-studio-plugin/skills` next to
the desktop-app checkout is picked up automatically. Remove any old `~/.claude/skills/<name>`
symlinks into this repo, or Claude Code shows every skill twice (`cuco-studio` and
`cuco:cuco-studio`).

**A version (arrangement) is immutable.** Different style or edited script = a new version.
