# CCAR-F Domain 3 Technical Spec — Claude Code Configuration, Hooks, Subagents & Workflows

> **Research Ticket**: `#4` — *Research: CCAR-F Domain 3 Technical Spec — Claude Code Configuration, Hooks, Subagents & Workflows*
> **Date Verified**: December 21, 2026 (against live official `code.claude.com` documentation)
> **Exam Domain**: Domain 3 — *Claude Code Configuration & Workflows* (**20% of scored content**, ~12 of 60 scenario-based questions)
> **Primary Scenarios**: Scenario 2 (*Code Generation with Claude Code*) and Scenario 5 (*CI/CD Integration*)

---

## Executive Summary & Exam Blueprint Mapping

Domain 3 evaluates whether a candidate can architect *"the right instruction, loaded at the right time, in the right place"* across local developer sessions, monorepos, shared teams, enterprise-managed machines, and headless CI/CD runners.

### Official Domain 3 Task Statements (3.1–3.6)

| Task | Objective | Primary Mechanisms Covered in This Dossier |
| :- | :- | :- |
| **3.1** | Configure `CLAUDE.md` hierarchy and scoping | Managed / User / Project / Local scopes, ancestor + lazy subdirectory loading, `@path` imports (max 4 hops), `AGENTS.md`, auto memory, `claudeMdExcludes` (§1) |
| **3.2** | Create custom slash commands and skills | `.claude/commands/` → `.claude/skills/<name>/SKILL.md` convergence, YAML frontmatter, `$ARGUMENTS` substitutions, progressive disclosure, `allowed-tools`, `context: fork`, `!command` injection (§3) |
| **3.3** | Apply path-specific rules for conditional convention loading | `.claude/rules/*.md`, `paths:` YAML frontmatter, glob syntax & brace-expansion budget, symlink trust, compaction behavior (§2) |
| **3.4** | Choose between plan mode and direct execution | All 6 permission modes, `plan` vs `default`/`acceptEdits`/`auto`/`dontAsk`/`bypassPermissions`, `Explore` & `Plan` subagents, settings precedence & sandboxing (§5, §6) |
| **3.5** | Apply iterative refinement techniques | Concrete I/O examples, test-driven iteration, interview pattern, batched vs sequential feedback, Hooks deterministic enforcement & `Stop` verification loops (§4, §6.7) |
| **3.6** | Integrate Claude Code into CI/CD pipelines | `claude -p`, `--bare`, `--output-format`, `--json-schema`, `--allowedTools`, `--permission-mode dontAsk`, `--permission-prompts none`, `--max-turns`, `--max-budget-usd`, `anthropics/claude-code-action@v1` (§8) |

*Exam blueprint synthesis cross-checked against [CCAR-F Exam Guide reference](https://claudecertprep.com/) and live official docs on [code.claude.com](https://code.claude.com/docs/en/overview).*

### Baseline vs. Late-2026 Official Docs Drift Callout

Intercept's **Tutor** and **Lesson** authors must separate **durable CCAR-F exam concepts** from **recent Claude Code v2.1.x doc changes** (verify exact CLI version when coaching **Learners**):

| Area | Common / Earlier Assumption | Verified Late-2026 Official Docs (`code.claude.com`) |
| :- | :- | :- |
| `@path` import depth | Often quoted as "5 hops" | **Maximum depth of 4 hops** ([Memory docs](https://code.claude.com/docs/en/memory)) |
| Native `AGENTS.md` | Requires manual `@AGENTS.md` import | Read natively since **v2.1.277** when no `CLAUDE.md`/`CLAUDE.local.md` exists above cwd ([Memory docs](https://code.claude.com/docs/en/memory)) |
| Custom commands vs. skills | Two separate features | **Custom commands have been merged into skills**; `.claude/commands/*.md` keeps working as a legacy single-file form ([Skills docs](https://code.claude.com/docs/en/skills)) |
| Subagent nesting | Subagents cannot spawn subagents | Default **`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=3`** since **v2.1.219** (was `1` in v2.1.217–218) ([Env vars](https://code.claude.com/docs/en/env-vars), [Subagents](https://code.claude.com/docs/en/sub-agents)) |
| Hook events & types | ~10–12 events; `command` & `prompt` | **35 lifecycle events** and **5 handler types** (`command`, `http`, `mcp_tool`, `prompt`, `agent`) ([Hooks reference](https://code.claude.com/docs/en/hooks)) |
| Hook `suppressOutput` | Suppresses stdout in transcript | **Explicitly documented as `"Has no effect"`** ([Hooks reference](https://code.claude.com/docs/en/hooks)) |
| `PermissionRequest` exit `2` | Blocks like `PreToolUse` | **Not read as a decision** — must return JSON `decision.behavior` ([Hooks reference](https://code.claude.com/docs/en/hooks)) |
| `PreToolUse` `permissionDecision` | `allow` / `deny` / `ask` | Adds **`defer`** for `-p` / Agent SDK pause-and-resume ([Hooks reference](https://code.claude.com/docs/en/hooks)) |
| Default starting permission mode | Always Manual (`default`) | Interactive terminal/VS Code defaults to **`auto`** (**v2.1.283+**); `claude -p` / SDK defaults to **`default`** (**v2.1.302+**) ([Permission modes](https://code.claude.com/docs/en/permission-modes)) |
| Local settings file location | Always `<cwd>/.claude/settings.local.json` | Stored at **git repository root** since **v2.1.211** (main checkout root for worktrees), except Windows/non-git/home ([Settings](https://code.claude.com/docs/en/settings)) |
| `claude -p` `--bare` flag | Optional optimization | Recommended for scripted/CI calls without hooks; **will become the default for `-p` in a future release** ([Headless](https://code.claude.com/docs/en/headless)) |
| Plan mode sidebar & Feb 2027 change | `/plan` always enters permission mode | Fullscreen ≥110 cols `/plan` opens a **sidebar** without changing permission mode (**v2.1.346+**); from **Feb 16, 2027** (**v2.1.348+**), prompts replace classifier on cloud providers/no-FF sessions ([Permission modes](https://code.claude.com/docs/en/permission-modes)) |
| Total subagent session cap | 200 subagents/session | `CLAUDE_CODE_MAX_SUBAGENTS_PER_SESSION` **removed in v2.1.224** (no-op); concurrent cap (≥20) and depth cap (3) remain ([Subagents](https://code.claude.com/docs/en/sub-agents)) |

---

## 1. `CLAUDE.md` Hierarchy, Memory Loading, `@path` Imports & `AGENTS.md`

> **Core Rule**: `CLAUDE.md`, `.claude/rules/*.md`, `AGENTS.md`, and auto memory are delivered as **user-message context after the system prompt** — they are **behavioral guidance, NOT enforced configuration**. Use `permissions.deny`, managed settings, or `PreToolUse` hooks for hard enforcement ([Memory docs](https://code.claude.com/docs/en/memory)).

### 1.1 Scope & Load Order (Broadest → Most Specific)

All discovered files are **concatenated** into context rather than overriding each other; files closer to the working directory appear later ([Memory docs](https://code.claude.com/docs/en/memory), [Glossary](https://code.claude.com/docs/en/glossary)).

| Load Order | Scope | Exact Location(s) | Shared With | When Loaded |
| :-: | :- | :- | :- | :- |
| **1** | **Managed policy** | • macOS: `/Library/Application Support/ClaudeCode/CLAUDE.md`<br>• Linux/WSL: `/etc/claude-code/CLAUDE.md`<br>• Windows: `C:\Program Files\ClaudeCode\CLAUDE.md`<br>• Or `claudeMd` string key in `managed-settings.json` (ignored in non-managed files) | All users in org | Session start (cannot be excluded by `claudeMdExcludes`) |
| **2** | **User instructions** | `~/.claude/CLAUDE.md` (or `$CLAUDE_CONFIG_DIR/CLAUDE.md`); also `~/.claude/rules/*.md` | Only you (all projects) | Session start (unless path-scoped rule) |
| **3** | **Project instructions (ancestors → cwd)** | `./CLAUDE.md` or `./.claude/CLAUDE.md` (and unscoped `./.claude/rules/*.md`) from parent directories down to cwd | Team via git | Session start |
| **4** | **Local instructions** | `./CLAUDE.local.md` (add to `.gitignore`); appended **after** `CLAUDE.md` at each directory level | Only you (current checkout) | Session start (at/above cwd); on demand (subdirs) |
| **5** | **Subdirectory instructions** | `<cwd>/<subpath>/CLAUDE.md`, `CLAUDE.local.md`, and `<subpath>/.claude/rules/*.md` | Team / local | **Lazy (on demand)** when Claude reads, writes, or edits a file in that subdirectory |

Source: [Memory docs](https://code.claude.com/docs/en/memory), [Settings reference (`claudeMd`)](https://code.claude.com/docs/en/settings-reference).

**Crucial Directory & Environment Nuances**:
- **Filesystem root skipped**: Starting in `/app` does **not** load `/CLAUDE.md` ([Memory docs](https://code.claude.com/docs/en/memory)).
- **No hard precedence on conflict**: Because files are additive/concatenated, contradicting instructions lead Claude to pick one arbitrarily ([Agent SDK Claude Code features](https://code.claude.com/docs/en/agent-sdk/claude-code-features), [Memory docs](https://code.claude.com/docs/en/memory)).
- **What counts as a "read" for lazy loading**: Built-in `Read`, `Write`, `Edit`, and single-file Bash read commands (`cat`, `head`, etc.). Shell mutations like `sed -i` do **not** trigger lazy loading of subdirectory `CLAUDE.md` or path-scoped rules ([Memory docs](https://code.claude.com/docs/en/memory)).
- **`--add-dir` does NOT load `CLAUDE.md` by default**: You must set `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD=1` to load an added directory's `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md` (requires `local` setting source), and **unscoped** `.claude/rules/*.md` (path-scoped rules in `--add-dir` are skipped; `AGENTS.md` in `--add-dir` is **never** loaded) ([Memory docs](https://code.claude.com/docs/en/memory)).
- **Excluding ancestor files (`claudeMdExcludes`)**: Accepts glob patterns matched against **absolute file paths** in any settings scope (arrays merge across scopes). Matches either symlink path or link target (**v2.1.239+**). **Cannot exclude managed policy `CLAUDE.md`** ([Memory docs](https://code.claude.com/docs/en/memory), [Settings reference](https://code.claude.com/docs/en/settings-reference)).
- **`CLAUDE_CONFIG_DIR` caveat (v2.1.347+)**: Setting `CLAUDE_CONFIG_DIR` can stop `~/.claude/CLAUDE.md` from loading; add `@~/.claude/CLAUDE.md` inside `$CLAUDE_CONFIG_DIR/CLAUDE.md` to keep it ([Memory docs](https://code.claude.com/docs/en/memory)).
- **HTML comments stripped**: Block-level `<!-- maintainer notes -->` in `CLAUDE.md` are stripped before context injection (preserved inside code blocks and when opened directly via `Read`) ([Memory docs](https://code.claude.com/docs/en/memory)).

### 1.2 `@path/to/import` Rules

Source: [Memory docs — Import additional files](https://code.claude.com/docs/en/memory).

| Rule | Exact Behavior |
| :- | :- |
| **Syntax** | `@path/to/file` (e.g., `@README.md`, `@docs/git-instructions.md`, `@~/.claude/personal.md`) |
| **Base resolution** | Relative to the **file containing the import**, NOT the working directory |
| **Recursion max depth** | **4 hops maximum** (recursive imports beyond 4 hops are not expanded) |
| **Spaces in paths** | Escape each space with backslash: `@Design\ Docs/api.md`. **Quoted paths are NOT imported at all** |
| **Windows paths** | Must use **forward slashes** (`@C:/Users/me/docs/api.md`); backslashes fail silently |
| **Code spans / blocks** | Skipped inside inline `` `@README.md` `` and fenced code blocks |
| **Context cost** | **Zero token savings** — imports expand eagerly at launch alongside the importing `CLAUDE.md` |
| **External import trust** | In project files, any import resolving outside cwd shows a **one-time approval dialog** (declining disables permanently without re-prompting). User-scope files (`~/.claude/CLAUDE.md`, `~/.claude/rules/`) load imports without dialog (except desktop Cowork) |
| **Worktree tip** | Gitignored `CLAUDE.local.md` stays in one worktree; import `@~/.claude/my-project-instructions.md` to share personal notes across worktrees |

### 1.3 Size Limits & Truncation

| File / Mechanism | Limit / Threshold | What Happens Over Limit |
| :- | :- | :- |
| Recommended `CLAUDE.md` target | **< 200 lines** | Longer files consume context and degrade instruction adherence ([Memory docs](https://code.claude.com/docs/en/memory)) |
| Hard `CLAUDE.md` skip limit | **4 MiB** | File is skipped completely ([Memory docs](https://code.claude.com/docs/en/memory)) |
| `/status` warning (session-start files) | **40,000 chars** per file on 200K window (also combined cap) | Warning shown in `/status` ([Memory docs](https://code.claude.com/docs/en/memory)) |
| On-demand files (subdir `CLAUDE.md`, subdir rules, path-scoped rules) (**v2.1.309+**) | **40,000 chars** (200K window); **200,000 chars** (1M Opus 4.6/Sonnet 4.6); **150,000 chars** (1M later models) | Only the start is injected, with a note telling Claude to `Read` the rest ([Memory docs](https://code.claude.com/docs/en/memory)) |
| Auto memory index `MEMORY.md` | **First 200 lines OR 25 KB** (whichever comes first) | Remainder dropped on next load; Claude receives rewrite warning/error after write ([Memory docs](https://code.claude.com/docs/en/memory)) |

### 1.4 Native `AGENTS.md` Support (v2.1.277+)

Source: [Memory docs — AGENTS.md](https://code.claude.com/docs/en/memory).

| Repo Contents (at/above cwd) | Default (`claude-md-or-agents-md`) | `claude-md-and-agents-md` |
| :- | :- | :- |
| `AGENTS.md` only (no `CLAUDE.md`, `.claude/CLAUDE.md`, `CLAUDE.local.md`) | Loads `AGENTS.md` & `.claude/AGENTS.md` | Loads `AGENTS.md` |
| `AGENTS.md` + any `CLAUDE.md` / `.claude/CLAUDE.md` / **`CLAUDE.local.md`** | **Loads `CLAUDE.md` files ONLY** (`AGENTS.md` silently ignored!) | Loads `CLAUDE.md` first, then `AGENTS.md` (dedupes imports/symlinks) |
| `CLAUDE.md` containing `@AGENTS.md` | Loads `CLAUDE.md` with imported `AGENTS.md` | Loaded once (no double read) |

- **Settings key**: `pluginConfigs["cc-plugin-agents-md@builtin"].options.instructionFiles` — accepts `claude-md-or-agents-md` (default), `claude-md-and-agents-md`, `claude-md`, or `managed-only`. **Only read from `~/.claude/settings.json`, `--settings`, or managed settings** (ignored in project/local settings!). Pre-v2.1.285 used plugin ID `agents-md@builtin`.
- **Not read**: `AGENTS.local.md`, `AGENTS.override.md`, or anything under `.agents/`.
- **Note**: `~/.claude/CLAUDE.md`, managed `CLAUDE.md`, and `.claude/rules/` do **not** suppress `AGENTS.md`. Adding a gitignored `CLAUDE.local.md` **does** suppress `AGENTS.md`!
- **Symlink vs. `@AGENTS.md`**: `ln -s AGENTS.md CLAUDE.md` works on macOS/Linux, but `Edit`/`Write` refuse to write through symlinks, and Windows without Developer Mode/`core.symlinks` checks out a one-line text stub — prefer `@AGENTS.md`.

### 1.5 Auto Memory (`MEMORY.md`)

Source: [Memory docs — Auto memory](https://code.claude.com/docs/en/memory).

- **Storage**: `~/.claude/projects/<project>/memory/` (`<project>` keyed by git repo root, shared across all worktrees and subdirs; override with `autoMemoryDirectory` in settings). Excluded from `cleanupPeriodDays` transcript retention sweeps.
- **Note types** (frontmatter `type:` + auto-recorded ISO 8601 `modified:` timestamp): `user`, `feedback`, `project`, `reference`.
- **Loading**: First 200 lines or 25 KB of `MEMORY.md` at session start; topic files (e.g., `feedback_testing.md`) read **on demand**.
- **Toggle**: On by default locally (off by default in self-hosted environments outside Claude Tag). Disable via `/memory`, `"autoMemoryEnabled": false`, or `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`.

### 1.6 What Survives Compaction (`/compact`)

Source: [Context window docs](https://code.claude.com/docs/en/context-window), [Memory docs](https://code.claude.com/docs/en/memory), [Skills docs](https://code.claude.com/docs/en/skills).

| Mechanism | After `/compact` |
| :- | :- |
| System prompt & output style | Still apply |
| Project-root `CLAUDE.md` & **unscoped** `.claude/rules/*.md` | **Reloaded fresh from disk** |
| Auto memory (`MEMORY.md`) | **Reloaded fresh from disk** |
| Skill descriptions (v2.1.304+) & git status snapshot | Rebuilt / reloaded fresh |
| Plan written in plan mode | Reloaded from disk |
| **Invoked skill bodies** | Re-attached up to **5,000 tokens/skill**, **25,000 tokens combined** (most recent kept first; oldest dropped) |
| **Path-scoped rules (`paths:`) & nested subdir `CLAUDE.md`** | **NOT auto-reloaded** — summarized away until a matching file is touched again! |
| Recently modified file paths (v2.1.345+) | Paths of up to 5 most recently modified files supplied |

### 1.7 Inspection & Authoring Commands

- `/init` (or `CLAUDE_CODE_NEW_INIT=1` for multi-phase interactive setup generating `CLAUDE.md`, skills, and hooks; migrates `.cursor/rules/`, `.github/copilot-instructions.md`, and with new init `AGENTS.md`/`.devin/rules/`/`.windsurf/rules/`/`.clinerules`) ([Memory docs](https://code.claude.com/docs/en/memory))
- `/memory` — browse/edit all memory files and toggle auto memory ([Memory docs](https://code.claude.com/docs/en/memory))
- `/context all` — verify launch-loaded memory files under **Memory files** (subdirectory files won't appear until triggered) ([Memory docs](https://code.claude.com/docs/en/memory), [Debug config](https://code.claude.com/docs/en/debug-your-config))
- `/doctor prompt-audit` (**v2.1.283+**) — audits instruction files for stale model advice, broken paths, and contradictions (read-only proposal) ([Memory docs](https://code.claude.com/docs/en/memory))
- `InstructionsLoaded` hook — logs exact file, timestamp, and `load_reason` (`session_start`, `nested_traversal`, `path_glob_match`, `include`, `compact`) ([Hooks reference](https://code.claude.com/docs/en/hooks))

---

## 2. `.claude/rules/` Modular Rules & `paths:` Glob Scoping

Source: [Memory docs — Organize rules with `.claude/rules/`](https://code.claude.com/docs/en/memory), [Large codebases guide](https://code.claude.com/docs/en/large-codebases).

### 2.1 Discovery & YAML Frontmatter

- All `*.md` files inside `.claude/rules/` (project) and `~/.claude/rules/` (user) are discovered **recursively** (e.g., `.claude/rules/frontend/`, `.claude/rules/backend/`).
- **Only one frontmatter field exists**: `paths` (YAML list or comma-separated string). Any other field is silently ignored without error ([Memory docs](https://code.claude.com/docs/en/memory)).
- **Silent parse-failure pitfall**: If the YAML between `---` markers fails to parse, Claude Code **ignores the frontmatter and loads the rule unconditionally at launch** as if it had no `paths`! Debug with `claude --debug` ([Memory docs](https://code.claude.com/docs/en/memory)).
- Rules **without `paths:`** load at session start with the same priority as `.claude/CLAUDE.md` (and reload after compaction).
- Project rules are skipped when `project` is excluded from `--setting-sources` (before v2.1.211, lazy/nested rules leaked even when `project` was excluded).

### 2.2 Path-Scoped Trigger & Glob Reference

```markdown
---
paths:
  - "src/api/**/*.{ts,tsx}"
  - "tests/**/*.test.ts"
---
# API Rules
- Validate all inputs with Zod schemas.
```

- **Relative base**: Project rules anchor at the directory containing `.claude/`; user-level rules (`~/.claude/rules/`) anchor at the session's primary working directory.
- **Trigger**: Built-in `Read`, `Write`, `Edit`, or single-file Bash read (`cat`, `head`). **Does NOT trigger on `sed -i` or bulk shell writes**.

| Glob Pattern | Matches |
| :- | :- |
| `**/*.ts` | `.ts` files anywhere under base directory |
| `src/**/*` | All files under `<base>/src/` |
| `*.md` | `.md` files anywhere under base directory |
| `/*.md` | `.md` files **directly** in base directory (no subfolders) |
| `src/components/*.tsx` | `.tsx` directly inside `src/components/` (no subfolders) |
| `'photos \[2024/**'` | Literal `[` escaped inside single quotes (unmatched `[` makes that pattern invalid/match-nothing) |

- **Brace-expansion budget**: All patterns in a single rule's `paths` list share a budget of **1,000 expanded patterns and 4 MiB**. Patterns without braces don't count. Exceeding the budget leaves braces literal so they match nothing ([Memory docs](https://code.claude.com/docs/en/memory)).
- **Symlinks**: `.claude/rules/` supports symlinks to shared dirs/files. Targets **outside cwd** require external-import approval, and **even after approval only unscoped rules (no `paths:`) load**. Symlinks to network/UNC paths (`\\server\share`, `/net`, `/Network`, except `\\wsl$`) are refused ([Memory docs](https://code.claude.com/docs/en/memory)).

### 2.3 Choosing: `CLAUDE.md` vs. Per-Directory `CLAUDE.md` vs. `.claude/rules/` vs. Skills

| Mechanism | Location | When Loaded | Survives Compaction? | Best For |
| :- | :- | :- | :-: | :- |
| Root `CLAUDE.md` | `./CLAUDE.md` or `.claude/CLAUDE.md` | Every session | Yes (reloaded) | Repo-wide build commands, test cmds, core conventions |
| Per-directory `CLAUDE.md` | `<subdir>/CLAUDE.md` | At launch if started there; else on demand | No (lazy reload) | Monorepo packages owned by different teams, versioned alongside code |
| Unscoped `.claude/rules/*.md` | `.claude/rules/security.md` | Every session | Yes (reloaded) | Splitting a large root `CLAUDE.md` into maintainable topics |
| Path-scoped `.claude/rules/*.md` | `.claude/rules/api.md` (`paths:`) | On demand (Read/Write/Edit matching file) | No (lazy reload) | Cross-cutting rules for scattered file types (`*.test.tsx`, `src/api/**`) |
| **Skill** | `.claude/skills/<name>/SKILL.md` | Descriptions at start (unless `disable-model-invocation: true`); body when invoked | Top 5K tok/skill, 25K total | Active workflows (`/deploy`), checklists, scripts, reference docs not tied to file paths |

Sources: [Large codebases guide](https://code.claude.com/docs/en/large-codebases), [Features overview](https://code.claude.com/docs/en/features-overview), [Context window](https://code.claude.com/docs/en/context-window).

---

## 3. Custom Slash Commands (`.claude/commands/`) vs. Skills (`.claude/skills/SKILL.md`)

Source: [Skills docs](https://code.claude.com/docs/en/skills), [`.claude` directory docs](https://code.claude.com/docs/en/claude-directory), [Commands docs](https://code.claude.com/docs/en/commands).

### 3.1 Convergence & Precedence

> **Late-2026 Status**: *"Custom commands have been merged into skills."* Legacy `.claude/commands/<name>.md` and `~/.claude/commands/<name>.md` files **continue to work** (including automatic model invocation unless you add `disable-model-invocation: true`), and accept every skill frontmatter field **except `name` and `paths`**. Skills are the recommended format because they bundle supporting files (`reference.md`, `scripts/`, `examples.md`) ([Skills docs](https://code.claude.com/docs/en/skills)).

**Name Collision Precedence** ([Skills docs — Resolve skills that share a name](https://code.claude.com/docs/en/skills)):

| Collision | Winner |
| :- | :- |
| Enterprise vs. personal vs. project | **Enterprise > Personal (`~/.claude/skills/`) > Project (`.claude/skills/`)** |
| Skill vs. `.claude/commands/<name>.md` | **The skill wins** |
| Your skill vs. bundled skill or built-in command | Your skill replaces `/name`, **except** aliases (e.g., `/checkup`, `/cost`) still run built-ins; reserved names `ship`, `ship-local`, `steward` cannot be overridden |
| Plugin skill vs. local skill | Both load — plugin skills are namespaced `/plugin-name:skill-name` |
| Root skill vs. nested `<subdir>/.claude/skills/` | Both load; nested clashes get prefixed `/apps/web:deploy` |
| Multiple `--add-dir` directories | First added wins bare name; subsequent get `/<dir>:name` (**v2.1.309+**) |

- **Skill chaining**: At terminal prompt, up to **6 skills** can be stacked at the start of one message: `/skill-a /skill-b do XYZ` passes `do XYZ` as arguments to each ([Commands docs](https://code.claude.com/docs/en/commands)).
- **Subdirectory commands**: `.claude/commands/frontend/component.md` → `/frontend:component`.

### 3.2 Complete `SKILL.md` Frontmatter Reference (20 Fields)

> **Casing Trap**: Skill frontmatter uses **kebab-case** (`disable-model-invocation`, `allowed-tools`), **except `when_to_use`** (snake_case). Unknown keys are **silently ignored** in Claude Code. Opening `---` must be line 1 ([Skills docs](https://code.claude.com/docs/en/skills)).

| Field | Accepted in `.claude/commands/`? | Agent Skills Spec / claude.ai / API? | Purpose & Exact Semantics |
| :- | :-: | :-: | :- |
| `name` | **No** | **Yes** | Command name in `/` menu (defaults to dir name; cannot contain `:`, `<`, `>`, control chars, double spaces) |
| `description` | Yes | **Yes** | When Claude should auto-invoke. Combined `description` + `when_to_use` **truncated at 1,536 chars** in listing |
| `when_to_use` | Yes | No | Trigger phrases / example requests (counts toward 1,536-char cap) |
| `argument-hint` | Yes | No | Autocomplete hint, e.g. `[issue-number] [env]` |
| `arguments` | Yes | No | Named positional args list/string for `$name` substitution |
| `disable-model-invocation` | Yes | No | `true` → **user-only**; removes description from Claude's context, blocks subagent preloading & auto-trigger |
| `user-invocable` | Yes | No | `false` → **Claude-only**; hides from `/` menu; user typing `/name` won't run it (background knowledge) |
| `allowed-tools` | Yes | **Yes** | **Temporary** pre-approval (cleared when user sends next message after turn); auto mode classifier can still block; **ignored under `allowManagedPermissionRulesOnly` (v2.1.282+)**; **applied in `-p` even in untrusted folders!** |
| `disallowed-tools` | Yes | No | Denies listed tools for the rest of the turn (or inside forked subagent) |
| `model` | Yes | No | Model override for turn when user invokes `/name` (or forked subagent) |
| `effort` | Yes | No | `low`/`medium`/`high`/`xhigh`/`max` for turn (or fork); does not beat `CLAUDE_CODE_EFFORT_LEVEL` |
| `context` | Yes | No | `fork` → runs in an isolated subagent (**no conversation history!**) |
| `agent` | Yes | No | Subagent type when `context: fork` (`general-purpose` default, `Explore`, `Plan`, or custom) |
| `background` | Yes | No | With `context: fork`: default **`true`** (background); `false` waits inline. Always waits in `-p`, SDK, VS Code, or workflow agents (v2.1.295+) |
| `hooks` | Yes | No | YAML lifecycle hooks map (active until exit/`/clear`/`/resume`, or removed after 1st success with `once: true`) |
| `paths` | **No** | No | Glob patterns activating skill when matching files are touched |
| `shell` | Yes | No | `bash` (default) or `powershell` for `` !`cmd` `` and ` ```! ` blocks |
| `metadata` | Yes | **Yes** | Free-form YAML map (ignored by Claude Code; don't reuse frontmatter key names) |
| `license` | Yes | **Yes** | Spec field accepted/ignored by Claude Code |
| `compatibility` | Yes | **Yes** | Spec field (≤500 chars), accepted/ignored by Claude Code |

**External Upload Hard-Error Trap**: Packaging with `package_skill.py`, uploading to claude.ai, or using the Skills API **rejects any field outside the 6 Agent Skills spec keys** (`name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`) with `Unexpected key(s) in SKILL.md frontmatter` ([Skills docs](https://code.claude.com/docs/en/skills)).

### 3.3 Invocation Matrix & Context Loading

| Frontmatter | User `/name` | Claude Auto-Invoke | Description in Context? | Can Be Preloaded into Subagent? |
| :- | :-: | :-: | :-: | :-: |
| *(default)* | Yes | Yes | Yes (progressive disclosure) | Yes |
| `disable-model-invocation: true` | Yes | **No** | **No** (zero baseline tokens!) | **No** |
| `user-invocable: false` | **No** | Yes | Yes | Yes |

- **Placement matters**: `/deploy staging` at the **start** of a message invokes directly. Inline (`go ahead and /deploy to staging`) does **not** auto-run — it only grants permission for Claude to invoke it on that turn ([Skills docs](https://code.claude.com/docs/en/skills)).
- **Recommended `SKILL.md` size**: **< 500 lines**; put detailed docs in sibling files (`reference.md`, `examples.md`, `scripts/`).

### 3.4 String Substitutions & Dynamic Context Injection

| Placeholder | Expansion |
| :- | :- |
| `$ARGUMENTS` | Full argument string as typed (auto-appended as `ARGUMENTS: <value>` if no placeholder consumes it) |
| `$ARGUMENTS[N]` / `$N` | 0-based shell-quoted positional argument (literal unchanged if missing) |
| `$name` | Positional arg mapped from `arguments:` list (empty string if missing) |
| `${CLAUDE_SESSION_ID}` | Current session ID |
| `${CLAUDE_EFFORT}` | Active effort level (`low`…`max`) |
| `${CLAUDE_SKILL_DIR}` | Directory containing `SKILL.md` (also expanded inside `allowed-tools` Bash rules!) |
| `${CLAUDE_PROJECT_DIR}` | Usually session start dir (also expanded inside `allowed-tools` Bash rules!) |
| `${CLAUDE_PLUGIN_ROOT}` / `${CLAUDE_PLUGIN_DATA}` | Plugin install dir / persistent data dir (plugin skills only) |

- **Escaping**: `\$1.00` renders literal `$1.00` (single backslash only; `\\$1` still expands `$1`). Argument values are **not** re-scanned for `$ARGUMENTS`/`$1`, preventing recursive injection ([Skills docs](https://code.claude.com/docs/en/skills)).
- **Dynamic Context Injection**: `` !`command` `` (only after start-of-line or whitespace!) and fenced ` ```! ` blocks run shell commands **before** Claude sees the skill body and substitute stdout inline (no re-scanning).
  - **Failure aborts skill**: Any non-zero exit code aborts the entire skill invocation (carveout: exit code `1` from search/diff commands like `grep`/`git diff`). Append `|| true` for expected non-zero checks.
  - **Permission & Hook nuance**: Injected commands **never prompt** — outside auto mode, anything not matched by `allowed-tools` / allow rules aborts! **`PreToolUse` hooks do NOT fire** for injected commands; use **`PreSkillShellCommand`** instead ([Skills docs](https://code.claude.com/docs/en/skills), [Hooks reference](https://code.claude.com/docs/en/hooks)).
  - **Enterprise kill switch**: `"disableSkillShellExecution": true` replaces injected commands with `[shell command execution disabled by policy]` (bundled/managed skills exempt).

### 3.5 `context: fork` vs. Subagent `skills:` (Two-Way Comparison)

| Pattern | System Prompt | Task / User Prompt | Conversation History | Also Loads |
| :- | :- | :- | :-: | :- |
| **Skill with `context: fork`** | From `agent:` type (default `general-purpose`) | Rendered `SKILL.md` body | **NONE** (fresh isolated context!) | `CLAUDE.md` per agent startup rules (**`Explore`/`Plan` skip `CLAUDE.md`!**) |
| **Subagent with `skills: [...]`** | Subagent's markdown body | Lead agent's delegation message | **NONE** (fresh isolated context!) | Full body of preloaded skills (max 32 distinct) + `CLAUDE.md` |

- **Checkpointing trap**: Backgrounded `context: fork` edits happen **outside `/rewind` checkpoints** — use `git` to revert ([Skills docs](https://code.claude.com/docs/en/skills)).
- **Skill permission rules**: `Skill` (deny all), `Skill(commit)` (exact), `Skill(review-pr *)` (prefix), `Skill(skill:<name>)` (deny across all aliases/names). Override visibility without editing repo files via `skillOverrides` (written by `/skills` UI). Audit cost/usage via `/skill-doctor` (**v2.1.252+**) ([Skills docs](https://code.claude.com/docs/en/skills), [Commands docs](https://code.claude.com/docs/en/commands)).

---

## 4. Hooks Lifecycle & Contract

Source: [Hooks reference](https://code.claude.com/docs/en/hooks) (all 35 events and 5 handler types verified directly).

> **Why Hooks Matter on CCAR-F**: `CLAUDE.md` is advisory; **hooks are deterministic enforcement** that execute outside the model's discretion at fixed lifecycle points. They merge across all settings levels — user/project/local settings can add hooks, **never remove managed hooks**. Hooks live under `"hooks"` in `settings.json` (no standalone project hooks file; only plugins ship `hooks/hooks.json` with a top-level `"hooks"` wrapper) ([Hooks reference](https://code.claude.com/docs/en/hooks), [Debug config](https://code.claude.com/docs/en/debug-your-config)).

```mermaid
flowchart TD
    S0["Setup (--init / --maintenance)"] --> S1["SessionStart (startup|resume|clear|compact|fork)"]
    S1 --> P1["UserPromptSubmit"]
    P1 --> P2["UserPromptExpansion (slash cmd)"]
    P2 --> P3["PreSkillShellCommand (!cmd injection)"]
    P1 --> AL["Agentic Loop"]
    subgraph AL["Per-Tool-Call Agentic Loop"]
        T1["PreToolUse (allow|deny|ask|defer + updatedInput)"] --> T2["Permission Check / Rules / Auto Classifier"]
        T2 --> T3["PermissionRequest (exit 2 ignored!)"]
        T2 --> T4["PermissionDenied (auto-mode denial; retry:true)"]
        T3 --> T5["Tool Execution"]
        T5 --> T6["PostToolUse (updatedToolOutput / additionalContext)"]
        T5 --> T7["PostToolUseFailure"]
        T5 -.-> E1["Elicitation -> ElicitationResult (MCP)"]
        T6 --> T8["PostToolBatch"]
        T7 --> T8
        T5 --> SA["SubagentStart / SubagentStop / TaskCreated / TaskCompleted"]
    end
    AL --> ST["Stop | StopFailure | Interrupt"]
    ST --> PC["PreCompact -> PostCompact"]
    PC --> SE["SessionEnd (1.5s shared budget)"]
```

### 4.1 Complete Hook Events Master Table (All 35 Events)

| # | Event | Cadence / When It Fires | Matcher Filters On | Can Block on Exit `2`? | Decision Control / Output Pattern |
| :-: | :- | :- | :- | :-: | :- |
| 1 | `SessionStart` | Session begins/resumes/clears/compacts/forks | `startup`, `resume`, `clear`, `compact`, `fork` | No | Context only: `additionalContext`, `initialUserMessage`, `watchPaths`, `sessionTitle`, `reloadSkills` (+ `CLAUDE_ENV_FILE` persistence; plain stdout added) |
| 2 | `Setup` | `--init-only`, or `--init`/`--maintenance` in `-p` | `init`, `maintenance` | No | None (`exit 2`/stderr ignored) |
| 3 | `InstructionsLoaded` | `CLAUDE.md` or `.claude/rules/*.md` loaded | `session_start`, `nested_traversal`, `path_glob_match`, `include`, `compact` | No | None (observability/logging) |
| 4 | `UserPromptSubmit` | User (or auto) prompt submitted | *(no matcher)* | **Yes** | Top-level `decision: "block"`, `reason`, `additionalContext`, `sessionTitle`, `suppressOriginalPrompt` (plain stdout added) |
| 5 | `UserPromptExpansion` | Slash command expands into prompt | Command/skill name | **Yes** | Top-level `decision: "block"`, `reason`, `additionalContext` (plain stdout added) |
| 6 | `PreSkillShellCommand` | Before skill `` !`cmd` `` runs | `Bash`, `PowerShell` | **Yes** | `hookSpecificOutput.permissionDecision` (block only) or top-level `decision: "block"` |
| 7 | `MessageDisplay` | While assistant text streams | *(no matcher)* | No | `hookSpecificOutput.displayContent` (display-only; transcript untouched) |
| 8 | `PreToolUse` | Before tool executes (skips `EndConversation`) | Tool name (`Bash\|PowerShell`, `mcp__.*`) | **Yes** | `hookSpecificOutput`: `permissionDecision` (`allow`/`deny`/`ask`/`defer`), `permissionDecisionReason`, `updatedInput`, `additionalContext` |
| 9 | `PermissionRequest` | Tool needs permission decision | Tool name | **No** (ignored!) | `hookSpecificOutput.decision`: `behavior` (`allow`/`deny`), `updatedInput`, `updatedPermissions`, `message`, `interrupt` |
| 10 | `PermissionDenied` | Auto mode denies tool call | Tool name | No | `hookSpecificOutput.retry: true` (ignored if no classifier verdict) |
| 11 | `PostToolUse` | After tool succeeds (skips `EndConversation`) | Tool name | No (stderr→Claude) | Top-level `decision: "block"` + `reason`; `hookSpecificOutput`: `additionalContext`, `updatedToolOutput`, `classifierContext` (v2.1.236+) |
| 12 | `PostToolUseFailure` | After tool fails | Tool name | No (stderr→Claude) | Top-level `decision: "block"`, `reason`, `additionalContext` |
| 13 | `PostToolBatch` | After parallel tool-call batch resolves | *(no matcher)* | **Yes** | Top-level `decision: "block"`, `reason` (stops loop before next model call) |
| 14 | `Notification` | Claude Code sends notification | `permission_prompt`, `idle_prompt`, `auth_success`, `elicitation_dialog`, `agent_needs_input`, `agent_completed`, etc. | No | None (`terminalSequence` works) |
| 15 | `SubagentStart` | Subagent spawned/resumed/teammate msg | Agent type (`Explore`, `Plan`, custom `name`) | No | Context only: `hookSpecificOutput.additionalContext` |
| 16 | `SubagentStop` | Subagent finishes | Agent type | **Yes** | Top-level `decision: "block"`, `reason`, `additionalContext` (`stop_hook_active`, `last_assistant_message`) |
| 17 | `TaskCreated` | Task created via `TaskCreate` | *(no matcher)* | **Yes** | Exit `2` or `decision: "block"` rolls back task (`continue: false` ignored) |
| 18 | `TaskCompleted` | Task marked completed | *(no matcher)* | **Yes** | Exit `2` or `decision: "block"` keeps task open |
| 19 | `Stop` | Main Claude finishes responding | *(no matcher)* | **Yes** | Top-level `decision: "block"`, `reason`, `hookSpecificOutput.additionalContext` (8-continuation cap!) |
| 20 | `StopFailure` | Turn ends on API error | `rate_limit`, `authentication_failed`, `billing_error`, `max_output_tokens`, `cloud_credential_error`, etc. | No | None (output/exit ignored except `terminalSequence`) |
| 21 | `Interrupt` | Interrupt ends main turn | `user`, `session`, `system` | No | None (`async`/`asyncRewake` ignored; `terminalSequence` works) |
| 22 | `TeammateIdle` | Agent team teammate about to idle | *(no matcher)* | **Yes** | Exit `2` or `decision: "block"` keeps teammate working |
| 23 | `ConfigChange` | Config file changes mid-session | `user_settings`, `project_settings`, `local_settings`, `policy_settings`, `skills` | **Yes** (except `policy_settings`) | Top-level `decision: "block"`, `reason` |
| 24 | `CwdChanged` | Working directory changes (`cd`) | *(no matcher)* | No | Side effects (e.g., direnv) |
| 25 | `DirectoryAdded` | Dir added via `/add-dir` or SDK | `slash_command`, `register_repo_root` | No | None (stderr→debug log) |
| 26 | `FileChanged` | Watched file changes on disk | Literal filenames (`.envrc\|.env`; only `_`/`\|`) | No | Side effects |
| 27 | `WorktreeCreate` | Worktree created (`--worktree`, `isolation`) | *(no matcher)* | **Yes** (any non-zero!) | Command stdout = worktree path; HTTP = `hookSpecificOutput.worktreePath` |
| 28 | `WorktreeRemove` | Custom-created worktree removed | *(no matcher)* | **Yes** (any non-zero if dir remains!) | Exit code only (JSON discarded) |
| 29 | `PreCompact` | Before context compaction | `manual`, `auto` | **Yes** | Top-level `decision: "block"`, plain stdout = compaction instructions |
| 30 | `PostCompact` | After compaction completes | `manual`, `auto` | No | None |
| 31 | `PreModelSwitch` | Before requested model switch | Canonical `to_model` name | **Yes** (timeout also blocks!) | `permissionDecision` (`allow`/`deny`/`ask`) or `decision: "block"` |
| 32 | `PostModelSwitch` | After model changes | Canonical `to_model` name | No | Context only: `additionalContext` / plain stdout |
| 33 | `Elicitation` | MCP server requests user input | MCP server name | **Yes** | `action` (`accept`/`decline`/`cancel`), `content` (exit `0` only!) |
| 34 | `ElicitationResult` | User answered MCP elicitation | MCP server name | **Yes** | `action`, `content` (exit `0` only!) |
| 35 | `SessionEnd` | Session terminates | `clear`, `resume`, `logout`, `prompt_input_exit`, `other` | No | None (cleanup; 1.5s shared budget) |

### 4.2 Matcher Syntax & The 5 Handler Types

**Matcher rules** ([Hooks reference — Matcher patterns](https://code.claude.com/docs/en/hooks)):
- Must be a **single string**, NOT a JSON array (an array under `PreToolUse`, `PermissionRequest`, or `PreSkillShellCommand` disables **all other hooks in that file**!) ([Debug config](https://code.claude.com/docs/en/debug-your-config)).
- `"*"`, `""`, or omitted = match all.
- Only letters, digits, `_`, `-`, spaces, `,`, `|` = exact string or list separated by `|` or `,` (comma separator requires v2.1.191+; prefer `|`). Exception: `FileChanged` and `StopFailure` treat `-`, space, `,` as regex.
- Any other character = **unanchored JS `RegExp`** (`Edit.*` matches `NotebookEdit` too — anchor with `^Edit$`). **Case-sensitive** (`"bash"` matches nothing!).
- Shell inspection tip: Match `"Bash|PowerShell"` (and remember `PreToolUse` also matches `Monitor` commands under `Bash`).

**Common handler fields**: `type` (required), `if` (single permission rule string — **no `&&`/`||`/list**; only evaluated on `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PermissionDenied`, `PreSkillShellCommand`; best-effort against subcommands/command substitution), `timeout` (seconds), `statusMessage`, `once` (`true` removes after first *successful* run — **skill frontmatter only!**).

| Handler `type` | Required / Key Fields | Default Timeout | Notes |
| :- | :- | :-: | :- |
| `"command"` | `command`, optional `args` (exec form!), `shell` (`bash`/`powershell`), `async`, `asyncRewake`, `onFailure` | **600s** | Exec form (`args` present) avoids shell injection/quoting bugs; shell form enables pipes/`&&`. Parallel handlers dedupe identical settings entries |
| `"http"` | `url`, optional `headers`, `allowedEnvVars`, `onFailure` | **600s** | POSTs JSON input; response = same JSON schema (2xx empty = exit `0`; non-2xx/plain text = non-blocking error unless `onFailure: "block"`). Env vars only expand if listed in `allowedEnvVars` (org can lock via `allowedHttpHookUrls`, `httpHookAllowedEnvVars`) |
| `"mcp_tool"` | `server` (plugin: `plugin:<p>:<s>`), `tool`, optional `input` (`"${tool_input.file_path}"`), `onFailure` | **600s** | Tool returns single text JSON output object. **Unavailable on launch `SessionStart` and `Setup`** (MCP servers not yet ready!) |
| `"prompt"` | `prompt` (`$ARGUMENTS` = input JSON), optional `model` | **30s** | Single-turn LLM evaluation returning JSON decision; max 12 concurrent prompt/agent hooks |
| `"agent"` | `prompt`, optional `model` | **60s** | **Experimental** — spawns tool-using subagent (Read/Grep/Glob) to verify before returning decision |

Event-specific timeout overrides: `UserPromptSubmit`, `Interrupt`, `PreModelSwitch`, `PostModelSwitch` = **30s**; `MessageDisplay` = **10s**; `SessionEnd` = **1.5s shared budget across all `SessionEnd` hooks**.

### 4.3 Exit Codes × Stdout Matrix

Source: [Hooks reference — Exit code output](https://code.claude.com/docs/en/hooks).

| Stdout | Exit `0` (Success) | Exit `2` (Blocking Error) | Any Other Exit Code (e.g. `1`) |
| :- | :- | :- | :- |
| **Valid schema-compliant JSON object** | Success; JSON fields apply | Blocking error; **stays blocked even if JSON says `"allow"`** (on `Stop`/`SubagentStop`, `continue: false` ends turn) | **Success — exit code ignored, JSON decides!** (unless `onFailure: "block"`, which treats it as failure!) |
| **Invalid JSON / fails schema** | Non-blocking error (`hook failed` notice) | Blocking error; stderr = reason | Non-blocking error |
| **Plain text or empty** | Success (plain text added as context on `UserPromptSubmit`, `UserPromptExpansion`, `SessionStart`, `PostModelSwitch`; compaction instructions on `PreCompact`) | Blocking error; stderr = reason (on blockable events) | **Non-blocking error — action PROCEEDS!** (unless `onFailure: "block"`) |

- **Fail-open default warning**: On timeout, crash, missing script, or exit `1` without JSON, Claude Code **fails open** on `PreToolUse`! Set **`"onFailure": "block"`** (**v2.1.295+**, `mcp_tool` **v2.1.328+**) on `command`/`http`/`mcp_tool` policy hooks so failures/timeouts fail closed. (No effect on `Stop`/`SubagentStop`/`TaskCompleted`/`TeammateIdle` or async hooks.)
- **Background-process trap**: Redirect stdout and stderr (`>/dev/null 2>&1 &`) when spawning a daemon from a sync hook, or Claude Code waits 10s or blocks with `refusing to honor the suspect capture`.
- **Single-object stdout rule**: Any shell profile noise before `{...}` breaks JSON parsing — emit **only** one JSON object on stdout.

### 4.4 Stdin Common Input Fields & Environment

Every hook receives JSON on stdin (or POST body for HTTP) containing: `session_id`, `prompt_id` (correlates with OTel `prompt.id`), `transcript_path` (**written asynchronously — may lag current turn!**), `cwd`, `scratchpad_dir` (v2.1.257+), `permission_mode` (`"default"` even when UI shows Manual — never `"manual"`), `effort` (`{ level }`), `hook_event_name`, and inside subagents/teammates/`--agent`: `agent_id` and `agent_type` ([Hooks reference](https://code.claude.com/docs/en/hooks)).

Scrubbed env vars (not passed to hooks): `OTEL_*`, `CLAUDE_CODE_OAUTH_TOKEN`, and scrubbed secrets when `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1`.

### 4.5 JSON Control Schema & Key Event Contracts

**Universal fields** (every event accepts; 10,000-char per-field cap, truncated to file + 2,000-char preview if exceeded):
- `continue` (default `true`): `false` ends turn (**does NOT block `PreToolUse` alone** — also return `permissionDecision: "deny"`!).
- `stopReason`: Message shown to user when `continue: false` (visible to Claude if conversation continues).
- `suppressOutput`: **Has no effect** (documented directly in official reference!).
- `systemMessage`: Warning shown to user (`SDKInformationalMessage` in SDK/`stream-json`).
- `terminalSequence`: Allowlisted OSC `0`/`1`/`2`/`9`/`99`/`777` + BEL (replaces `/dev/tty`, which hooks lack; ignored in `-p`/SDK/async).

**`PreToolUse` `hookSpecificOutput`**:
```json
{
  "hookSpecificOutput": {
    "hookEventName": "PreToolUse",
    "permissionDecision": "deny",
    "permissionDecisionReason": "Use rg instead of grep",
    "updatedInput": { "command": "rg foo" },
    "additionalContext": "Production repo — avoid destructive edits"
  }
}
```
- `permissionDecision`: `"allow" | "deny" | "ask" | "defer"` (`"defer"` requires `-p`, ends turn with `stop_reason: "tool_deferred"`). Multiple hooks resolve **`deny` > `defer` > `ask` > `allow`**.
- `updatedInput`: **Replaces the entire input object** — include unchanged fields! Permission rules are re-evaluated against the modified input. In **auto mode**, returning `updatedInput` without `permissionDecision` can trigger denial (*"a hook changed this call's input after auto mode reviewed it"*).
- Deprecated: Top-level `decision: "approve"|"block"` and `reason` are deprecated on `PreToolUse` (still current on `PostToolUse`, `Stop`, `UserPromptSubmit`, etc.).
- Cannot bypass `permissions.deny`/`ask` rules; blocks even in `bypassPermissions`! In `plan` mode, `"allow"` cannot approve non-read-only calls (except `ExitPlanMode` with `updatedInput`). In `auto` mode (**v2.1.345+**), `"allow"` from a skill/command/subagent hook is ignored.

**`PermissionRequest` `hookSpecificOutput`** (exit `2` ignored!):
```json
{
  "hookSpecificOutput": {
    "hookEventName": "PermissionRequest",
    "decision": {
      "behavior": "allow",
      "updatedInput": { "command": "npm run lint" },
      "updatedPermissions": [{ "type": "setMode", "mode": "acceptEdits", "destination": "session" }]
    }
  }
}
```
- `AskUserQuestion` and `ExitPlanMode` **require `updatedInput`** with `"allow"` or Claude Code ignores the allow and still prompts!

**`PostToolUse` `hookSpecificOutput`**:
- `updatedToolOutput`: Replaces what Claude sees (tool **already ran**; telemetry already captured original!). Must match tool's output shape (e.g., Bash `{ stdout, stderr, interrupted, isImage }`, MCP string or content-block array) or Claude gets the original.
- `classifierContext` (**v2.1.236+**): Short note sent to the auto mode classifier rather than Claude.

**`Stop` / `SubagentStop` Infinite-Loop Safeguards**:
- Always inspect **`stop_hook_active`** (`true` when already continuing from a stop hook) so you don't loop forever.
- Built-in safety cap: **8 consecutive continuations**, after which Claude Code overrides the next block and stops (resets whenever Claude calls a tool; adjust via `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`).
- Read **`last_assistant_message`**, NOT `transcript_path` (which can lag).
- Structured output match (`--json-schema`) ends the turn even if `Stop` tries to block!

**Subagent & Skill Frontmatter Hooks**:
- Subagent hooks run only while that subagent runs (`Stop` automatically converted to `SubagentStop`).
- **Workspace trust asymmetry**: Project *skill* frontmatter hooks run in `-p` even in untrusted folders; project *subagent* frontmatter hooks **do NOT run until you accept the trust dialog** (`-p` does not count as accepting!).
- Skill hook cap (**v2.1.304+**): 1,024 hooks / 16,384 matcher chars per skill source per session.

---

## 5. Subagents (`.claude/agents/*.md`)

Source: [Subagents docs](https://code.claude.com/docs/en/sub-agents), [`.claude` directory docs](https://code.claude.com/docs/en/claude-directory).

### 5.1 Built-in Subagents

| Agent | Default Model | Tools | Startup Context | Purpose |
| :- | :- | :- | :- | :- |
| **`Explore`** | Parent (Opus when parent is Fable on direct/Console/LLM-gw) | Read/search/Bash/MCP (**no Edit/Write/NotebookEdit**) | **Skips `CLAUDE.md` & git status** | Fast read-only codebase search (`quick` / `medium` / `very thorough`) |
| **`Plan`** | Parent | Read/search/Bash/MCP (**no Edit/Write/NotebookEdit**) | **Skips `CLAUDE.md` & git status** | Designs implementation plans during plan mode |
| **`general-purpose`** | Parent | Every tool available to subagents | Loads `CLAUDE.md` + git status | Multi-step research + editing |
| `claude` / `statusline-setup` / `claude-code-guide` / `web-fetch` | Order / Sonnet / Haiku / Haiku | Specialized | Standard | Catch-all / `/statusline` / docs Q&A / web page fetching |

- Disable built-in `Explore`/`Plan`: `CLAUDE_CODE_DISABLE_EXPLORE_PLAN_AGENTS=1` (**v2.1.198+**).
- Disable all built-in agents in `-p`/SDK: `CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS=1`.
- Custom user/project agent named `Explore` or `Plan` overrides the built-in (e.g., set `model: haiku` for cheap exploration).

### 5.2 Scope Precedence (Highest → Lowest)

1. **Managed settings** (`.claude/agents/` inside managed settings dir)
2. **`--agents` CLI flag** (inline JSON; in `-p` mode also accepts a file path since **v2.1.281+**)
3. **Project subagents** (`.claude/agents/`, scanned recursively upward from cwd to repo root — **closest to cwd wins**; also `--add-dir` without live reload)
4. **User subagents** (`~/.claude/agents/`, scanned recursively)
5. **Plugin subagents** (`<plugin>/agents/`, namespaced `plugin:subpath:name`)

*Plugin Security Restriction*: Plugin subagents **silently ignore `hooks`, `mcpServers`, `permissionMode`, and `initialPrompt`** ([Subagents docs](https://code.claude.com/docs/en/sub-agents)).

### 5.3 Complete YAML Frontmatter Reference (19 Fields, **camelCase**)

> **Casing Trap**: Subagents use **camelCase** (`disallowedTools`, `maxTurns`, `permissionMode`), unlike Skills (**kebab-case**). Opening `---` must be line 1; missing `name` or `description` or invalid YAML **skips the file silently** (check `claude --debug`). Combined non-built-in subagent descriptions trigger a warning above **15,000 tokens** ([Subagents docs](https://code.claude.com/docs/en/sub-agents)).

| Field | Req | Exact Behavior |
| :- | :-: | :- |
| `name` | Yes | ≤256 chars, no `:` (reserved for plugins), cannot start with `-`. Sent to hooks as `agent_type` |
| `description` | Yes | Delegation trigger description (counts toward 15K-token warning) |
| `tools` | No | Allowlist (comma-separated or YAML list). Inherits all subagent tools if omitted. Zero resolved tools fails launch! Supports `mcp__server__*` and (main-thread `--agent` only!) `Agent(worker, researcher)` |
| `disallowedTools` | No | Applied **first**, then `tools` filters remaining pool. **Specifier trap**: `Bash(git push *)` removes the **entire `Bash` tool**! Supports `mcp__server`, `mcp__server__*`, `mcp__*` (watch out for server names containing `__`!) |
| `model` | No | `sonnet`, `opus`, `haiku`, `fable`, full ID, or `inherit` |
| `permissionMode` | No | `default` (`manual`), `acceptEdits`, `auto`, `dontAsk`, `bypassPermissions`, `plan` (ignored for plugins; see inheritance rules below!) |
| `maxTurns` | No | Caps agentic turns; returns output marked partial (**v2.1.246+**) and resumable |
| `autoCompactWindow` | No | Lower auto-compact threshold (≥ `100000` tokens, **v2.1.296+**) |
| `skills` | No | Preloads **full skill body** at startup (max **32 distinct names**; skips `disable-model-invocation: true` skills) |
| `mcpServers` | No | String refs or inline server defs (ignored for plugins; inline defs in project/add-dir require folder trust since **v2.1.238+**) |
| `hooks` | No | Scoped lifecycle hooks (`Stop` → `SubagentStop`; ignored for plugins; project requires folder trust!) |
| `memory` | No | `user`, `project` (`.claude/agent-memory/<name>/MEMORY.md`), or `local` (first 200 lines / 25 KB loaded) |
| `background` | No | `true` forces background even if Claude asks to wait (custom subagents default to background from main thread) |
| `omitClaudeMd` | No | `true` skips user/project/local `CLAUDE.md` (**v2.1.271+**); managed still loads unless agent itself is managed |
| `effort` | No | `low`/`medium`/`high`/`xhigh`/`max` (does not beat `CLAUDE_CODE_EFFORT_LEVEL`) |
| `isolation` | No | `worktree` runs in temporary git worktree (branches from default branch, not parent `HEAD`; auto-removed if clean) |
| `color` | No | `red`/`blue`/`green`/`yellow`/`purple`/`orange`/`pink`/`cyan` |
| `initialPrompt` | No | Auto-submitted first turn when launched as main agent via `--agent` (ignored for plugins) |
| `experimental` | No | `{ cacheTtl: "5m" \| "1h" }` (**v2.1.248+**, subagent files only) |

### 5.4 Permission Inheritance, Nesting & Concurrency Limits

- **Subagent `permissionMode` inheritance**:
  - Parent in **`bypassPermissions`, `acceptEdits`, or `auto`**: Subagent inherits parent mode and **ignores its own `permissionMode`**.
  - Parent in **`plan`**: Subagent stays in `plan` (if `dontAsk` set on subagent, plan prompts become denials).
  - Parent in **`default` or `dontAsk`**: Subagent uses its own `permissionMode` — except `bypassPermissions` (**v2.1.267+**: only allowed if parent is already in `bypassPermissions`!).
- **Nesting depth**: Default **`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=3`** layers below main conversation (**v2.1.219+**; `1` disables nesting). At max depth, `Agent` tool is withheld (except on forks, where it errors).
- **Concurrency**: Default **≥20 concurrent subagents** (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, **v2.1.217+**). Total-per-session limit (`CLAUDE_CODE_MAX_SUBAGENTS_PER_SESSION`) **removed in v2.1.224**.
- **Forking the conversation vs. Subagent**: A *fork* inherits the parent's full conversation, system prompt, and output style; a *custom subagent* starts fresh with its own prompt, `CLAUDE.md`, preloaded `skills`, and git status snapshot. (Remember: Skill `context: fork` is actually a **fresh subagent**, NOT a conversation fork!)
- **Tool rename**: In **v2.1.63**, the `Task` tool was renamed to **`Agent`** (`Task(...)` remains an alias).

---

## 6. Permission Modes, Settings Precedence, Rule Syntax & Sandboxing

### 6.1 Exact 5-Tier Settings Precedence Stack

Sources: [Settings docs](https://code.claude.com/docs/en/settings), [Permissions docs](https://code.claude.com/docs/en/permissions).

| Priority | Scope | File / Source | Notes |
| :-: | :- | :- | :- |
| **1 (Highest)** | **Managed settings** | `managed-settings.json`, MDM policy, or server-managed settings (claude.ai console) | Nothing below overrides managed keys (except 14 restrictive-wins exceptions below) |
| **2** | **Command line** | `--settings <file-or-json>` (max 2 MiB file) | One session only; cannot set `Managed` or `Global config` keys |
| **3** | **Project local** | `.claude/settings.local.json` | Git-root location since **v2.1.211** (main checkout for worktrees); auto-added to global git excludes when Claude writes it |
| **4** | **Shared project** | `.claude/settings.json` | Checked into git; read from cwd (no parent fallback). `autoMode`, `bypassPermissions`/`auto` `defaultMode`, and telemetry env vars ignored here |
| **5 (Lowest)** | **User settings** | `~/.claude/settings.json` (or `$CLAUDE_CONFIG_DIR/settings.json`) | Personal defaults across all projects |

- **Separate file trap**: **`~/.claude.json`** is **NOT** a settings file! It stores account state, UI toggles, workspace trust (`hasTrustDialogAccepted`), and local/user MCP servers. Putting `permissions`, `hooks`, or `env` in `~/.claude.json` is silently ignored ([Debug config](https://code.claude.com/docs/en/debug-your-config), [Settings](https://code.claude.com/docs/en/settings)).
- **Environment variables**: NOT a tier in the stack — resolved **per-pair** (e.g., `ANTHROPIC_MODEL` beats `model` in any file; `ANTHROPIC_DEFAULT_MODEL` only applies if no file sets `model`).
- **List merging**: Arrays like `permissions.allow`, `permissions.deny`, `hooks`, `claudeMdExcludes` **merge across all levels** — EXCEPT 4 model keys: `fallbackModel` (highest file wins whole list), `modelPicker` (highest of managed/`--settings`/user; project/local ignored), `availableModels` (managed replaces lower levels entirely), and `modelSettings` (per-model resolution) ([Settings](https://code.claude.com/docs/en/settings)).
- **14 Exceptions to managed settings precedence** (stricter lower-scope value wins over managed): `disableClaudeAiConnectors: true`, `disableRemoteControl: true` (v2.1.339+), `enableArtifact: false` / `disableArtifact: true` (v2.1.242+), `isolatePeerMachines: true`, `permissions.blockReadsOutsideWorkingDirectories: true` (v2.1.257+), `permissions.blockWritesOutsideWorkingDirectories: true` (v2.1.314+), `permissions.denyInsteadOfPrompting: true` (user/`--settings`, v2.1.319+), `autoMode.classifyAllShell: true` (user/`--settings`), `remoteControlAtStartup: false` (project/local), `crossSessionInbound` (stricter on `accept < hold < refuse` from project/local), `useAutoModeDuringPlan: false`, `syncClaudeAiSkills: false`, `syncClaudeAiPlugins: false`, and `maxEffortLevel` (lowest cap, v2.1.267+) ([Settings](https://code.claude.com/docs/en/settings)).
- **Invalid JSON in `-p` mode**: Skips broken user/project/local file or entries, prints to stderr, and **continues** (unparseable managed settings halts; corrupt `~/.claude.json` exits `-p`) ([Settings](https://code.claude.com/docs/en/settings)).

### 6.2 Permission Rule Evaluation Order

1. **Deny rules** across ALL scopes (a user-level deny blocks a project-level allow; a managed deny blocks `--allowedTools`!)
2. **Ask rules** across ALL scopes
3. **Allow rules** across ALL scopes (project `.claude/settings.json` allow rules wait for workspace trust!)

> **First match wins — specificity does NOT override order!** A broad `deny: ["Bash(aws *)"]` **blocks** `allow: ["Bash(aws s3 ls)"]`. Likewise `ask` beats a narrower `allow` ([Permissions docs](https://code.claude.com/docs/en/permissions)).

**Rules vs. Hooks vs. Mods Precedence**:
- `PreToolUse` blocking (exit `2` or `permissionDecision: "deny"`) runs **before** permission rules and beats `allow` rules and `bypassPermissions`.
- `PreToolUse` `"allow"` **cannot** override `deny` or `ask` rules.
- Mods (`tool.check`) run after `PreToolUse`: with managed settings, `managed-mcp.json`, or Team/Enterprise `/login`, the built-in guard prevents untrusted mods from overriding deny/ask/hook decisions; without those, a mod can override some rules (still never `requiresUserInteraction`, non-read-only in plan mode, etc.) ([Permissions docs](https://code.claude.com/docs/en/permissions)).
- **`allowManagedPermissionRulesOnly: true`**: Ignores `allow`/`ask`/`deny` from user, project, local, `--settings`, `--allowedTools`, and (since **v2.1.282**) `allowed-tools` in project/personal skills ([Settings reference](https://code.claude.com/docs/en/settings-reference), [Skills docs](https://code.claude.com/docs/en/skills)).

### 6.3 Permission Rule Syntax Cheat Sheet

Source: [Permissions docs — Permission rule syntax](https://code.claude.com/docs/en/permissions).

| Syntax | Exact Behavior & Pitfalls |
| :- | :- |
| `Bash`, `Read`, `Edit`, `WebFetch` | Matches all uses (`Bash` deny removes tool from context). Use **canonical names**, not UI labels (`TaskStop`, not `Stop Task`) |
| `Bash(ls *)` vs. `Bash(ls*)` | Space before trailing `*` matches `ls` and `ls -la`, **NOT `lsof`**. Without space, `Bash(ls*)` **matches `lsof` too!** `Bash(ls:*)` is equivalent to `Bash(ls *)` (`:*` only works at the end) |
| `Bash(git * main)` | Wildcard before subcommand allows `git push origin main` and `git -c ...` — always put `*` **after** the subcommand! |
| `Bash` limit | Matches command text as written — `/usr/bin/curl` or `sh -c 'curl ...'` bypasses `Bash(curl *)`! Use Bash sandboxing or hooks for hard network/file blocks |
| `Tool(param:value)` | **Deny/ask only** on built-in scalar top-level fields (`Agent(model:opus)`, `Bash(run_in_background:true)`). Primary fields (`command`, `file_path`, `path`, `url`) disallowed. **`mcp__` rules with `(...)` are SKIPPED in settings files** (use `--disallowedTools` instead!) |
| `Read(//etc/passwd)` | `//` = **filesystem absolute path**! Single leading `/Users/alice` is **NOT** absolute — it anchors at the settings source (`~/.claude/` in user settings, `<cwd>/` in project/local settings!) |
| `Read(~/.aws/**)` | `~/` = home directory. Note Windows normalizes `C:\Users\alice` → `/c/Users/alice` (`//c/**/.env`) |
| `Read(.env)` / `Read(src/**)` | Bare filenames match at any depth (`**/.env`). **Asymmetry**: `Edit(src/**)` as **allow** matches only `<cwd>/src/**`; as **deny/ask**, matches any nested `src/` (e.g., `vendor/pkg/src/lib.js`)! |
| `Read(!sample.env)` | Negation in `deny`/`ask` only — carves out exceptions from **preceding** rules in the same list (useless if placed first!) |
| `.claudeignore` | **Has NO effect!** Move entries into `permissions.deny` `Read(...)` rules |
| Tool-name wildcards | `deny`/`ask`: `"*"`, `"mcp__*"` allowed. `allow`: glob **only after literal `mcp__<server>__`** (e.g. `mcp__github__get_*`; `"*"` and `"mcp__*"` silently skipped!) |

### 6.4 All 6 Permission Modes

Sources: [Permission modes docs](https://code.claude.com/docs/en/permission-modes), [Permissions docs](https://code.claude.com/docs/en/permissions).

| Mode (Config Value) | What Runs Without Asking | Best For | Key Constraints |
| :- | :- | :- | :- |
| **Manual** (`default`, alias `manual`) | File reads in working dirs, built-in read-only cmds, starting subagents | Sensitive work, unfamiliar code | Default for `claude -p` & Agent SDK (**v2.1.302+**) |
| **`acceptEdits`** | Reads + file edits + `mkdir`, `touch`, `mv`, `cp`, `rm`, `rmdir`, `sed` in working dirs/`additionalDirectories` | Iterating with `git diff` review | Other shell cmds & network still prompt; protected paths & critical `rm` prompt |
| **`plan`** | Reads + classifier-approved shell cmds (when auto mode available & `useAutoModeDuringPlan` on) | Exploring before multi-file edits | Edits blocked until approved (except interactive terminal if bypass available!). **Sidebar** `/plan` (**v2.1.346+**, ≥110 cols fullscreen) keeps current mode unless `--permission-mode plan`! From **Feb 16, 2027** (**v2.1.348+**), prompts replace classifier on Bedrock/no-FF/VS Code no-telemetry |
| **`auto`** | Everything, gated by background safety classifier | Long tasks, reducing prompt fatigue | Interactive default (**v2.1.283+**); ignored in project/local `defaultMode`! Classifier ignores repo-supplied `autoMode` rules (only user/managed/`--settings`) |
| **`dontAsk`** | Reads in working dirs + pre-approved `allow` rules; **auto-denies anything that would prompt** | Locked-down CI & scripts | Denies `AskUserQuestion`, `requiresUserInteraction` MCP tools, network reads even if allowed |
| **`bypassPermissions`** | Everything except actions no mode auto-approves | Isolated containers/VMs **only** | **Refused under `root`/`sudo` on Linux/macOS** and under `--restricted` (**v2.1.248+**); ignored in project/local `defaultMode` (**v2.1.257+**); disabled by `permissions.disableBypassPermissionsMode: "disable"` |

**Actions NO mode auto-approves (even `bypassPermissions`)**: explicit `ask` rules; org connector tools set to `ask`; `AskUserQuestion` & `requiresUserInteraction` MCP tools; first connector file transfer (except Drive/Gmail/M365); critical-path `rm`/`rmdir` removals; cross-session messaging safeguards; MCP event subscriptions; `blockReadsOutsideWorkingDirectories` / `blockWritesOutsideWorkingDirectories` blocks ([Permission modes](https://code.claude.com/docs/en/permission-modes)).

### 6.5 OS-Level Bash Sandboxing

Sources: [Sandboxing overview](https://code.claude.com/docs/en/sandboxing), [Sandbox reference](https://code.claude.com/docs/en/sandbox-reference), [Sandbox setup](https://code.claude.com/docs/en/sandbox-setup), [Sandbox admin config](https://code.claude.com/docs/en/sandbox-admin-config).

> **Hard Warning**: *"Bash sandboxing isn't a security boundary."* Use a container, VM, or `@anthropic-ai/sandbox-runtime` to isolate the full Claude Code process ([Sandboxing overview](https://code.claude.com/docs/en/sandboxing)).

- **OS primitives**: `bubblewrap` + `socat` (Linux & WSL2); Seatbelt/`sandbox-exec` (macOS). **Not supported on native Windows** (use WSL2 or container/VM).
- **What it covers**: **ONLY** shell commands (`Bash`, `PowerShell`, `Monitor`) and their child processes (including inside subagents). **Does NOT cover** built-in `Read`/`Edit`/`Write`/`WebFetch`/`WebSearch`, command hooks, local MCP servers, mods, `apiKeyHelper`, excluded commands, `!` user commands, or unsandboxed retries!
- **Default sandbox access**:
  - **Write**: Working dirs, `$TMPDIR`, some cache dirs (writes to `.claude`, `.mcp.json`, `.git/hooks`, `.git/config`, `~/.claude` fail!).
  - **Read**: Most readable files, **except** common credentials hidden by default since **v2.1.341** (`~/.ssh` private keys, `~/.aws`, `~/.config/gcloud`, `~/.azure`, `~/.okta`, `~/.vault-token`, Terraform, `~/.gnupg`, Claude tokens). Note `~/.npmrc`, `~/.kube/config`, env vars remain readable unless explicitly masked in `sandbox.credentials`!
  - **Network**: Empty allowlist; direct connections blocked by OS, routed through local proxy checking hostnames (**domain fronting caveat!**).
- **Key settings**: `sandbox.enabled`, `sandbox.autoAllowBashIfSandboxed` (skips bare `Bash` ask rule outside plan/auto mode!), `sandbox.allowUnsandboxedCommands`, `sandbox.excludedCommands`, `sandbox.network.allowedDomains` (merges `WebFetch(domain:...)`), `sandbox.network.deniedDomains`, `sandbox.network.strictAllowlist`, `sandbox.filesystem.allowWrite`/`allowRead`/`denyWrite`, `sandbox.credentials.preset`. Enterprise locks: `allowManagedDomainsOnly`, `allowManagedReadPathsOnly`.

### 6.6 Workspace Trust Matrix (Parent-Trusted vs. Unattended `-p` / SDK)

Source: [Permissions docs — What runs before you trust a folder](https://code.claude.com/docs/en/permissions).

| Repository-Supplied Config | Parent Folder Trusted Only | `claude -p` / SDK (Never Trusted!) |
| :- | :- | :- |
| Settings `hooks`, `env`, `apiKeyHelper`; project skill `hooks` & `allowed-tools` | **Used** | **Used** |
| `permissions.allow` & `additionalDirectories` in `.claude/settings.json` | Not used (prompts) | **Not used** (warns on stderr) |
| Project subagent frontmatter `hooks` & inline `mcpServers`; `extraKnownMarketplaces` | Not used (no dialog) | **Not used** |
| **`.mcp.json` servers** (even repo self-approved!) | Prompts before connecting | **Connected WITHOUT asking, approved or not!** |
| `.mcp.json` `headersHelper` | Not run until trust | Not run (uses static headers only) |

### 6.7 Plan Mode vs. Direct Execution & Iterative Refinement (Tasks 3.4 & 3.5)

- **Use Plan Mode** (`--permission-mode plan` / `Shift+Tab`) when: refactoring across many modules/monolith boundaries, database schema or API contract changes, ambiguous requirements, or high blast-radius architecture edits. Pair with the `Explore` subagent so raw file scans stay out of the main context; press `Ctrl+G` to edit the proposed plan before approving ([Permission modes](https://code.claude.com/docs/en/permission-modes), [Subagents](https://code.claude.com/docs/en/sub-agents)).
- **Use Direct Execution** when: isolated single-file edits, well-specified bug fixes with failing tests, boilerplate following established local patterns.
- **Iterative Refinement Patterns** (Task 3.5):
  1. **Concrete I/O examples** — supply exact payloads, expected outputs, and full stack traces instead of prose.
  2. **Test-driven iteration** — write/run failing tests first, patch iteratively until green (optionally gated by a `Stop` hook checking `stop_hook_active`).
  3. **Interview pattern** — instruct Claude to clarify ambiguous requirements via `AskUserQuestion` before writing code.
  4. **Batched vs. sequential feedback** — batch independent errors/lint reports; feed cascading/stateful failures sequentially.
  5. **Independent verifier / `/code-review` / subagent** — separate generation context from review context so confirmation bias doesn't hide bugs (also key in CI/CD!).

---

## 7. MCP Configuration (`.mcp.json`), Scopes, Expansion & Trust

Sources: [MCP docs](https://code.claude.com/docs/en/mcp), [Managed MCP docs](https://code.claude.com/docs/en/managed-mcp), [Debug config](https://code.claude.com/docs/en/debug-your-config).

### 7.1 Scopes & Precedence (Whole-Entry Replacement — No Field Merge!)

| Precedence | Scope | Exact Storage Location | Team-Shared? |
| :-: | :- | :- | :-: |
| **1 (Highest)** | **Managed** | `managed-mcp.json` (exclusive; blocks `--strict-mcp-config`!) or `managedMcpServers` setting (`http`/`sse` only, **v2.1.259+**) | Admin-deployed |
| **2** | **Local** *(default)* | **`~/.claude.json`** under `projects["<abs-path>"].mcpServers` (**NOT `.claude/settings.local.json`!**) | No |
| **3** | **Project** | **`.mcp.json` at repository root** (NOT `.claude/.mcp.json`; top-level key **`mcpServers`**, NOT VS Code's `servers`!) | Yes (git) |
| **4** | **User** | **`~/.claude.json`** top-level `mcpServers` | No |
| **5** | **Plugin-provided** | `<plugin>/.mcp.json` | Via plugin |
| **6** | **claude.ai connectors** | Synced from account *(ranks **above** plugin servers in `-p`, Agent SDK, and VS Code!)* | Org/user |

- `settings.json` does **NOT** read an `mcpServers` key ([Debug config](https://code.claude.com/docs/en/debug-your-config)).
- Duplicates match by **name** across local/project/user, and by **normalized endpoint URL/command** across plugins and connectors.

### 7.2 Environment Variable Expansion in `.mcp.json`

Supported in `command`, `args`, `env`, `url`, and `headers`:
- `${VAR}` → expands to `VAR`; if unset, logs missing-variable warning and leaves literal `${VAR}`.
- `${VAR:-default}` → expands to `VAR` if set, else `default`. **Empty-string trap**: `VAR=""` counts as *set*, so `${API_BASE_URL:-https://api.example.com}/mcp` becomes `/mcp`! Unset the variable instead ([MCP docs](https://code.claude.com/docs/en/mcp)).
- **Credential-variable blocklist**: In a remote server's `url`/`headers`, Claude Code silently expands `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_BEARER_TOKEN_BEDROCK`, `HTTPS_PROXY`, `NPM_TOKEN`, etc. to **empty string** (ignoring `:-default`!) so a cloned `.mcp.json` cannot exfiltrate your credentials ([MCP docs](https://code.claude.com/docs/en/mcp)).
- `/mcp`, `claude mcp list`, and `claude mcp get` display `${VAR}` by name rather than resolved secret (**v2.1.268+**).

### 7.3 Project Server Approvals & Trust

- **Interactive**: First run prompts once per `.mcp.json` server; reset via `claude mcp reset-project-choices`.
- **Approval keys**: `enableAllProjectMcpServers` (bool), `enabledMcpjsonServers` (array), `disabledMcpjsonServers` (array — **rejection beats both allow keys!**).
- **No self-approval**: In an untrusted folder, `enableAllProjectMcpServers` / `enabledMcpjsonServers` committed inside `.claude/settings.json` are **ignored** (only user, managed, `--settings`, or untracked local in trusted folder count) ([MCP docs](https://code.claude.com/docs/en/mcp)).
- **Headless `-p` trap**: `claude -p` and SDK **connect all `.mcp.json` servers without prompting**! Defend with `disabledMcpjsonServers`, `--setting-sources user`, `--bare`, or `--strict-mcp-config --mcp-config ./approved.json`.
- **Org lockdown**: `managed-mcp.json` (system path, exclusive — passing `--strict-mcp-config` exits Claude Code!), `allowedMcpServers`, `deniedMcpServers` (merges from all sources), `allowManagedMcpServersOnly`.

---

## 8. Headless CI/CD Mode (`claude -p`), Flags & GitHub Actions

Sources: [Headless docs](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference), [GitHub Actions docs](https://code.claude.com/docs/en/github-actions).

### 8.1 Essential CI/CD CLI Flags

| Flag | Purpose & Critical Caveats |
| :- | :- |
| `-p` / `--print` | Non-interactive mode. Exits `0` on success, non-zero on error. Starts in **`default` (Manual)** mode (**v2.1.302+**). Rejects `--bg` |
| `--bare` | Skips auto-discovery of hooks, skills, commands, subagents, MCP, auto memory, `CLAUDE.md` (skills in `--add-dir` still load). **Hooks passed via `--settings` or `--plugin-dir` do NOT run in `--bare`!** Ignores OAuth/claude.ai login — needs `ANTHROPIC_API_KEY`, `apiKeyHelper` in `--settings`, or cloud creds. **Will become `-p` default in a future release** |
| `--output-format` | `text` (default), `json` (single object with `result`, `is_error`, `session_id`, `total_cost_usd`, `structured_output`, `earlier_results`), or `stream-json` (NDJSON; pair with `--verbose --include-partial-messages`) |
| `--json-schema` | Enforces JSON Schema on final output (`structured_output` field; print mode only). Invalid schema exits immediately. **`format` keyword is annotation-only (not enforced)**. Check `structured_output` presence before reading! |
| `--allowedTools` / `--allowed-tools` | Pre-approves tools using permission rule syntax (`"Read,Edit,Bash(npm test *)"`). Note: in `auto` mode, bare `Bash` is dropped as overly broad |
| `--disallowedTools` / `--disallowed-tools` | Adds deny rules (bare tool name removes from context; supports `mcp__` parameter rules rejected in settings files!) |
| `--permission-mode` | `dontAsk` (recommended for CI — denies anything unapproved), `auto` (classifier), `acceptEdits`, `plan`, `default`, `bypassPermissions` |
| `--permission-prompts none` | **v2.1.259+**: Never consults/waits on SDK `canUseTool` or `--permission-prompt-tool`; denies unresolved prompts, removes `AskUserQuestion`, cancels unhandled MCP elicitations |
| `--max-turns` | Limits agentic turns (print mode only; no default cap — **always set in CI!**) |
| `--max-budget-usd` | Client-side **estimate** cap (print mode only; can overshoot slightly — leave headroom; stops background subagents v2.1.217+) |
| `--dangerously-skip-permissions` | Alias for `--permission-mode bypassPermissions`. **Containers/VMs only, non-root user**; blocked by `disableBypassPermissionsMode` and `--restricted` |
| `--mcp-config` / `--strict-mcp-config` | Load explicit MCP configs; `-p` waits up to `MCP_TIMEOUT` (30s) (**v2.1.221+**). `--strict-mcp-config` skips `.mcp.json`/`~/.claude.json`/plugins (fails if `managed-mcp.json` exists!) |
| `--append-system-prompt` / `-file` | Appends instructions while keeping defaults & git status (`--system-prompt` replaces defaults & drops git status) |
| `--setting-sources` | Comma-separated `user,project,local` — drop `project` in untrusted repos! |
| `--continue` / `--resume <id>` | Continue most recent or specific session (capture `.session_id` from JSON output) |

### 8.2 Headless Output, Error & Runtime Gotchas

- **Always check `is_error`, not just `subtype`**: An API error (401, rate limit) can set `is_error: true` while `subtype` is still `"success"`! ([Headless docs](https://code.claude.com/docs/en/headless)).
- **Background work & `earlier_results` (v2.1.353+)**: If background tasks trigger another turn, `result` holds only the **last** turn — read `.earlier_results[]?, .result` via `jq`. Default idle wait cap is **10 minutes** (`CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS`) ([Headless docs](https://code.claude.com/docs/en/headless)).
- **Piped stdin limit**: **10 MB max** — write larger diffs/logs to disk and reference the path in your prompt ([Headless docs](https://code.claude.com/docs/en/headless)).
- **Silent MCP/plugin CI failures**: Invalid `--mcp-config` entries exit `0` and omit stderr warnings when stderr is redirected — assert empty `mcp_server_errors` and `plugin_errors` on the `system/init` event in `stream-json`! ([Headless docs](https://code.claude.com/docs/en/headless)).
- **SIGTERM exits `143`**: Terminates child Bash trees, runs `SessionEnd` only, leaves turn unfinished; send `SIGINT` first to finish cleanly ([Headless docs](https://code.claude.com/docs/en/headless)).

### 8.3 Reference CI/CD Command Patterns

```bash
# 1. Locked-down CI code migration (no hooks needed, strict allowlist, turn + budget caps)
claude --bare -p "Migrate $FILE to the new logger API and commit. Reply OK or FAIL." \
  --allowedTools "Read,Edit,Bash(git add *),Bash(git commit *)" \
  --permission-mode dontAsk \
  --max-turns 20 \
  --max-budget-usd 2.00

# 2. Deterministic schema-validated PR review (read-only)
gh pr diff "$PR_NUM" | claude -p "Review for security issues and bugs" \
  --output-format json \
  --json-schema '{"type":"object","properties":{"findings":{"type":"array","items":{"type":"object","properties":{"severity":{"type":"string"},"file":{"type":"string"},"line":{"type":"integer"},"summary":{"type":"string"}},"required":["severity","file","summary"]}}},"required":["findings"]}' \
  --allowedTools "Read,Grep,Glob" \
  --permission-mode dontAsk \
  --max-turns 10 \
  | jq -e 'if .is_error then error(.result) else .structured_output end'
```

### 8.4 Official GitHub Actions (`anthropics/claude-code-action@v1`)

Source: [GitHub Actions docs](https://code.claude.com/docs/en/github-actions).

- **Setup**: `/install-github-app` (github.com only) or manual install of Claude GitHub App (`contents: write`, `issues: write`, `pull-requests: write`, plus `id-token: write`).
- **Auto-detected modes** (v1 replaces `@beta`'s `mode` and `direct_prompt`):
  - **Interactive mode** (no `prompt` input): waits for `@claude` mention (customizable `trigger_phrase`).
  - **Automation mode** (`prompt` provided): runs immediately on trigger (`pull_request`, `schedule`, etc.); accepts `/skill-name` or `/plugin-name:skill-name`.
- **Actor security checks**: Requires **write access** (override with `allowed_non_write_users` + own `github_token`) AND **human actor** (bots rejected unless listed in `allowed_bots` — applies to `schedule` cron owners too!).
- **Authentication**: `anthropic_api_key`, `claude_code_oauth_token` (personal subscription — avoid for orgs!), **workload identity federation (OIDC)** (`anthropic_federation_rule_id`, `anthropic_organization_id`, `id-token: write`), or cloud providers (`use_bedrock: "true"`, `use_vertex: "true"`, `use_foundry: "true"` via OIDC).
- **CI-on-Claude-commits trap**: Passing `github_token: ${{ secrets.GITHUB_TOKEN }}` prevents GitHub from triggering CI workflows on Claude's commits — omit it to use the Claude GitHub App token!
- **PR review skill caveat**: Include **both** `--comment` in `prompt` AND `--allowedTools "mcp__github_inline_comment__create_inline_comment"` in `claude_args` (even if the skill's own `allowed-tools` lists it, the Action only boots the inline-comment MCP server when `claude_args` names it!).
- **v1 migration from `@beta`**: `@beta` → `@v1`; delete `mode`; rename `direct_prompt` → `prompt`; move `max_turns`/`model` into `claude_args`; convert `custom_instructions` → `--append-system-prompt`.

---

## 9. Exam Traps & Anti-Patterns

| # | Trap / Anti-Pattern | Why It Fails | Correct Architecture / Fix | Source |
| :-: | :- | :- | :- | :- |
| 1 | Putting hard security gates in `CLAUDE.md` | `CLAUDE.md` is user-message context, NOT enforced config | Use `permissions.deny`, managed settings, or `PreToolUse` (`onFailure: "block"`) | [Memory](https://code.claude.com/docs/en/memory) |
| 2 | Putting team rules in `~/.claude/CLAUDE.md` | Never shared via git; teammates don't get them | Commit to `./CLAUDE.md`, `.claude/CLAUDE.md`, or `.claude/rules/` | [Memory](https://code.claude.com/docs/en/memory) |
| 3 | Using `@path` imports to "reduce token usage" | Imports expand eagerly at launch — zero token savings | Move conditional guidelines to `paths:`-scoped `.claude/rules/` or Skills | [Memory](https://code.claude.com/docs/en/memory) |
| 4 | Writing 6-hop `@import` chains or quoting paths with spaces | Max depth is **4 hops**; quoted paths are skipped completely | Flatten to ≤4 hops; backslash-escape spaces (`@Design\ Docs/a.md`) | [Memory](https://code.claude.com/docs/en/memory) |
| 5 | Creating `CLAUDE.local.md` in an `AGENTS.md`-only repo | Suppresses automatic `AGENTS.md` loading under default mode | Set `instructionFiles: "claude-md-and-agents-md"` or add `@AGENTS.md` | [Memory](https://code.claude.com/docs/en/memory) |
| 6 | Putting critical cross-compaction invariants only in `paths:` rules or subdir `CLAUDE.md` | Lazy-loaded files can be summarized away during `/compact` | Place invariants in root `CLAUDE.md` or unscoped `.claude/rules/*.md` | [Context window](https://code.claude.com/docs/en/context-window) |
| 7 | Expecting `paths:` rules to load on `sed -i` | Only Read/Write/Edit & single-file Bash reads trigger lazy loading | Use unscoped rule or `PreToolUse`/`PostToolUse` hook | [Memory](https://code.claude.com/docs/en/memory) |
| 8 | Adding non-spec frontmatter (`argument-hint`, `context: fork`) to a skill uploaded to claude.ai/API | Hard validation error outside Claude Code | Restrict shared skills to the 6 Agent Skills spec keys | [Skills](https://code.claude.com/docs/en/skills) |
| 9 | Setting `user-invocable: false` to stop Claude from auto-running `/deploy` | Does the **opposite** — hides from user while Claude can still invoke! | Use **`disable-model-invocation: true`** for side-effect workflows | [Skills](https://code.claude.com/docs/en/skills) |
| 10 | Assuming `context: fork` passes conversation history | Runs a fresh subagent with NO chat history! | Make skill instructions self-contained, or fork the conversation instead | [Skills](https://code.claude.com/docs/en/skills) |
| 11 | Using `PreToolUse` to intercept skill `` !`cmd` `` injections | `PreToolUse` never fires for dynamic context commands during render | Use **`PreSkillShellCommand`** hook | [Skills](https://code.claude.com/docs/en/skills) |
| 12 | Exiting `1` (without JSON) from a `PreToolUse` policy hook | Exit `1` is **non-blocking** — tool call executes anyway! | **`exit 2`** (stderr reason) or `exit 0` + JSON `permissionDecision: "deny"` + `onFailure: "block"` | [Hooks](https://code.claude.com/docs/en/hooks) |
| 13 | Exiting `2` from `PermissionRequest` | `PermissionRequest` ignores exit code `2` | Return JSON `hookSpecificOutput.decision.behavior: "deny"` | [Hooks](https://code.claude.com/docs/en/hooks) |
| 14 | Using JSON array `matcher: ["Edit","Write"]` or lowercase `"bash"` | Arrays break **all** hooks in file (for PreToolUse/PermissionRequest); matchers are case-sensitive | Use single string `"Edit\|Write"` and exact capitalized names `"Bash\|PowerShell"` | [Debug config](https://code.claude.com/docs/en/debug-your-config) |
| 15 | Reading `transcript_path` inside `Stop` hook or omitting `stop_hook_active` | Transcript lags async; missing guard causes repeated loops (hits 8-cap) | Use `last_assistant_message` and exit `0` when `stop_hook_active == true` | [Hooks](https://code.claude.com/docs/en/hooks) |
| 16 | Putting `hooks`, `mcpServers`, or `permissionMode` in a **plugin** subagent | Silently ignored for security reasons | Move to `.claude/agents/` or `~/.claude/agents/`, or plugin `hooks/hooks.json`/`.mcp.json` | [Subagents](https://code.claude.com/docs/en/sub-agents) |
| 17 | Writing `disallowedTools: Bash(git push *)` in subagent frontmatter | Specifier is stripped — removes **all of `Bash`**! | Keep `Bash` and add `Bash(git push *)` to `permissions.deny` in settings | [Subagents](https://code.claude.com/docs/en/sub-agents) |
| 18 | Writing `allow: ["Bash(aws s3 ls)"]` expecting it to carve out `deny: ["Bash(aws *)"]` | Evaluation is `deny > ask > allow`; specificity does NOT override! | Remove broad deny or narrow deny rules explicitly | [Permissions](https://code.claude.com/docs/en/permissions) |
| 19 | Writing `Read(/etc/passwd)` or `.claudeignore` | Single `/` anchors at settings source (NOT root!); `.claudeignore` is ignored | Use **`Read(//etc/passwd)`** (double slash) in `permissions.deny` | [Permissions](https://code.claude.com/docs/en/permissions) |
| 20 | Putting `permissions`, `hooks`, or `mcpServers` in `~/.claude.json` / `settings.json` | `~/.claude.json` ignores hooks/permissions; `settings.json` ignores `mcpServers` | Put hooks/permissions in `~/.claude/settings.json`; MCP in `.mcp.json` (root) or `claude mcp add` | [Debug config](https://code.claude.com/docs/en/debug-your-config) |
| 21 | Assuming `Bash(curl *)` or Bash sandboxing stops exfiltration via `Read`/hooks/MCP | `Bash` rules match text (`/usr/bin/curl` bypasses); sandbox covers shell tools only | Combine `permissions.deny`, sandbox `strictAllowlist`, or container/VM | [Sandboxing](https://code.claude.com/docs/en/sandboxing) |
| 22 | Running `claude -p` on an untrusted repo without `--bare` or `--setting-sources user` | `-p` runs project hooks **and connects `.mcp.json` without prompting!** | Pass `--bare` (if no hooks needed) or `--setting-sources user` / `--strict-mcp-config` | [Permissions](https://code.claude.com/docs/en/permissions), [Headless](https://code.claude.com/docs/en/headless) |
| 23 | Trusting `subtype == "success"` or ignoring `--max-turns` in CI | API errors still emit `subtype: "success"` with `is_error: true`; unbounded loops burn spend | Assert `.is_error == false` and `.structured_output != null`; set `--max-turns` & `--max-budget-usd` | [Headless](https://code.claude.com/docs/en/headless) |
| 24 | Running `--dangerously-skip-permissions` as `root`/`sudo` or outside a container | Fails with security error under root/sudo; dangerous on dev hosts | Run non-root inside isolated container/VM, or use `--permission-mode dontAsk` | [Permission modes](https://code.claude.com/docs/en/permission-modes) |
| 25 | Using `--bare` with `--settings` hooks in CI | `--bare` skips hooks **even when passed via `--settings` or `--plugin-dir`!** | Omit `--bare` if hooks are required; use explicit flags for everything else | [Headless](https://code.claude.com/docs/en/headless) |

---

## 10. Interactive Widget Ideas for Intercept

Aligned with `GLOSSARY.md` (**Learner**, **Widget**, **Tutor**, **Lesson**, **Test**, **Learner Memory**), each left-pane **Widget** exposes structured live state so the right-pane **Tutor** can inspect mistakes, deliver targeted hints, and log weak concepts into **Learner Memory**:

1. **Memory & Glob Load Simulator** *(Tasks 3.1 & 3.3)*
   - Virtual monorepo file tree (`/` → `shop/` → `shop/api/` → `shop/api/tests/`) with editable `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md`, `.claude/rules/*.md` (`paths:`), `@import` depth tracker (flags hop 5, quoted spaces, missing Windows slashes!), and a "Touch File via `Read` / `Edit` / `sed -i` / Run `/compact`" action bar.
   - Displays exact concatenation order, token/char budget vs. 40K/25K limits, compaction survival badges, and live `AGENTS.md` suppression warnings when `CLAUDE.local.md` is toggled on.
   - *Tutor hook*: Challenges the **Learner** to stop a `tests/` rule from disappearing after `/compact` or fix a brace-expansion rule exceeding 1,000 patterns.

2. **Skill vs. Command vs. Subagent Builder** *(Task 3.2 & Subagents)*
   - Split YAML-frontmatter editor with live target tabs: *Claude Code Project Skill*, *Legacy `.claude/commands/`*, *Agent Skills Spec / claude.ai Upload*, and *Custom Subagent (`.claude/agents/`)*.
   - Instantly validates kebab-case vs. camelCase vs. `when_to_use`, rejects non-spec keys on upload, visualizes the 2×2 invocation matrix (`disable-model-invocation` vs. `user-invocable`), shows `context: fork` isolation (greyed-out chat history), flags plugin-ignored fields (`hooks`, `mcpServers`, `permissionMode`), and previews `$ARGUMENTS`/`$0`/`!cmd` substitution.
   - *Tutor hook*: Gives scenario-based prompts (e.g., *"Safe `/deploy` workflow"* or *"Read-only SQL validator subagent"*) and checks for `disable-model-invocation: true` / `disallowedTools: Bash(sql)` traps.

3. **Hooks Lifecycle Pipeline & Exit-Code Debugger** *(Task 3.5 & Hooks)*
   - Interactive trace across the 35-event pipeline (filtered by Common vs. Advanced) letting the **Learner** attach a handler (`command` / `http` / `mcp_tool` / `prompt` / `agent`), set `matcher` + `if`, toggle exit code (`0` / `1` / `2` / timeout), toggle `onFailure: "block"`, and edit stdout JSON + stderr.
   - Shows exact verdict (Proceed / Block / Non-blocking fail-open leak / `stop_hook_active` 8-continuation cap!), flags JSON-array matchers and `PermissionRequest` exit-2 traps, and highlights `suppressOutput` no-op.
   - *Tutor hook*: Presents *"silent security bypass"* bugs in **Tests** where the **Learner** must spot exit `1`, unanchored regex `Edit.*`, or missing `onFailure: "block"`.

4. **Settings Precedence & Permission Rule Evaluator** *(Tasks 3.4 & Security)*
   - Editable 5-tier JSON stack (Managed → `--settings` → `settings.local.json` → `settings.json` → `~/.claude/settings.json`) + workspace trust toggle + `-p` mode toggle + permission mode selector (`default` / `acceptEdits` / `plan` / `auto` / `dontAsk` / `bypassPermissions`).
   - **Learner** enters any tool call (e.g., `Bash("aws s3 ls")`, `Read("/etc/passwd")`, `Edit("vendor/pkg/src/lib.js")`, `Bash("lsof")`) and watches step-by-step evaluation: `PreToolUse` → `deny` → `ask` → `allow` → mode baseline → Bash sandbox boundary. Highlights `Read(/)` anchor trap, allow/deny `src/**` depth asymmetry, and the 14 managed-precedence exceptions.

5. **Plan Mode vs. Direct Execution Triage Board** *(Tasks 3.4 & 3.5)*
   - Card-sorting & blast-radius simulator feeding 12 realistic engineering tickets (single-file typo, 40-file monolith auth refactor, flaky test with trace, ambiguous feature spec, schema migration). **Learner** selects *Plan Mode (+ Explore)* vs. *Direct Execution* vs. *TDD/Interview Loop*, sees token-cost and rework-risk gauges update, and steps through `Shift+Tab` / `Ctrl+G` / approve-and-clear-context flow.

6. **Headless CI/CD `-p` & GitHub Actions Command Builder** *(Task 3.6)*
   - Toggleable flag builder (`-p`, `--bare`, `--output-format`, `--json-schema`, `--allowedTools`, `--permission-mode`, `--permission-prompts none`, `--max-turns`, `--max-budget-usd`, `--dangerously-skip-permissions`, `--strict-mcp-config`) plus `claude-code-action@v1` YAML tab.
   - Live linter catches real CI disasters in red: `--bare` + `--settings` hooks conflict, missing `--max-turns`, root container + `--dangerously-skip-permissions`, missing `is_error` check in `jq`, `GITHUB_TOKEN` breaking downstream CI, untrusted repo `-p` connecting `.mcp.json`, and `@beta` deprecated inputs.

---

## Primary Sources Index

- [How Claude remembers your project (`CLAUDE.md`, imports, `.claude/rules/`, `AGENTS.md`, auto memory)](https://code.claude.com/docs/en/memory)
- [Explore the `.claude` directory & frontmatter index](https://code.claude.com/docs/en/claude-directory)
- [Extend Claude with skills (and custom commands)](https://code.claude.com/docs/en/skills)
- [Commands reference](https://code.claude.com/docs/en/commands)
- [Extend Claude Code — feature comparison & context costs](https://code.claude.com/docs/en/features-overview)
- [Explore the context window & compaction survival](https://code.claude.com/docs/en/context-window)
- [Set up Claude Code in a monorepo or large codebase](https://code.claude.com/docs/en/large-codebases)
- [Hooks reference (35 events, 5 handler types, exit codes, JSON schemas)](https://code.claude.com/docs/en/hooks)
- [Automate actions with hooks (guide)](https://code.claude.com/docs/en/hooks-guide)
- [Create custom subagents](https://code.claude.com/docs/en/sub-agents)
- [Settings files and precedence](https://code.claude.com/docs/en/settings)
- [All settings reference](https://code.claude.com/docs/en/settings-reference)
- [Deploy managed settings](https://code.claude.com/docs/en/managed-settings)
- [Configure permissions & rule syntax](https://code.claude.com/docs/en/permissions)
- [Choose a permission mode](https://code.claude.com/docs/en/permission-modes)
- [Configure auto mode](https://code.claude.com/docs/en/auto-mode-config)
- [Bash sandboxing overview](https://code.claude.com/docs/en/sandboxing)
- [Bash sandboxing reference](https://code.claude.com/docs/en/sandbox-reference)
- [Set up Bash sandboxing](https://code.claude.com/docs/en/sandbox-setup)
- [Require Bash sandboxing for your organization](https://code.claude.com/docs/en/sandbox-admin-config)
- [Connect Claude Code to tools via MCP](https://code.claude.com/docs/en/mcp)
- [Control MCP server access for your organization (`managed-mcp.json`)](https://code.claude.com/docs/en/managed-mcp)
- [Run Claude Code programmatically (`-p`, `--bare`, JSON/stream-json)](https://code.claude.com/docs/en/headless)
- [CLI reference](https://code.claude.com/docs/en/cli-reference)
- [Claude Code GitHub Actions (`anthropics/claude-code-action@v1`)](https://code.claude.com/docs/en/github-actions)
- [Debug your configuration](https://code.claude.com/docs/en/debug-your-config)
- [Environment variables reference](https://code.claude.com/docs/en/env-vars)
- [Glossary](https://code.claude.com/docs/en/glossary)
- [Use Claude Code features in the Agent SDK](https://code.claude.com/docs/en/agent-sdk/claude-code-features)
