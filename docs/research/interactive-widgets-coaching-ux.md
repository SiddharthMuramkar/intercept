# Interactive Technical Widget Systems & Split-Pane Coaching UX Architecture

> **Status:** Primary-source research dossier for [Intercept Issue #9](https://github.com/SiddharthMuramkar/intercept/issues/9) (feeds directly into decision ticket [#11](https://github.com/SiddharthMuramkar/intercept/issues/11)).
> **Date:** December 2026
> **Scope:** Production **Widget** rendering stack (React 19, SSR-safe), bidirectional **Widget ↔ Tutor** state synchronization, active-learning pedagogy synthesis (`shipped-it.dev` + best-in-class interactive explainers + cognitive science), a 12-engine parameterized **Widget** catalogue covering all 5 **Exam Domains** and 6 **Exam Scenarios** of CCAR-F v1.2, and a mathematically verified **Pi Field Guide**-inspired dark obsidian design token specification.

---

## 1. Executive Summary & Top Recommendations

| Decision Area | Recommended Default | Why (Primary-Source Evidence) |
| :--- | :--- | :--- |
| **Split-pane shell** | `react-resizable-panels` **4.27.5** (`Group`, `Panel`, `Separator`), default 55% left (**Widget**) / 45% right (**Lesson** & **Tutor**), cookie-persisted SSR `defaultLayout` | Zero runtime deps, 53.1 KiB min+gz, WAI-ARIA Window Splitter keyboard support, React 19 `elementRef` cleanup fix in 4.27.1, eliminates SSR CLS when reading layout from cookies ([releases](https://github.com/bvaughn/react-resizable-panels/releases), [npm spec](https://javascriptlibraries.com/package/react-resizable-panels)). |
| **Node/orchestration graphs** | `@xyflow/react` **13.1.0** + `@dagrejs/dagre` (~15.8 kB gz) for branching/multi-agent topologies; custom accessible SVG/HTML for linear pipelines (<6 nodes) | `@xyflow/react` ships SSR support (explicit `width`, `height`, `handles`), keyboard tab/select/pan, and `aria-live="assertive"` announcements at 87.5 kB min+gz ([docs](https://reactflow.dev/learn/advanced-use/ssr-ssg-configuration), [a11y](https://reactflow.dev/learn/advanced-use/accessibility), [Bundlephobia](https://bundlephobia.com/package/@xyflow/react)). Avoid `elkjs` (150–390+ kB gz GWT port) unless nested cross-boundary sub-flows strictly require it ([React Flow layouting](https://reactflow.dev/learn/layouting/layouting)). |
| **Editable configs & schemas** | **`@codemirror/view` 6.44.3** + custom `@codemirror/lint` backed by **`zod` 4.6.7** (`z.fromJSONSchema()`) or Ajv — **not** Monaco, **not** `codemirror-json-schema` | CodeMirror 6 is ~157 kB gz vs Monaco's ~704 kB gz (+1.2 MB JSON mode + 2 workers; 1.5 s vs 6.7 s ready on slow 4G) ([benchmark commit](https://git.stroblme.de/Fluksio/app/commit/87e750c776bd18a4fe734f963d497be79037d5a9)). `codemirror-json-schema` unconditionally bundles ~280 kB of YAML parsing ([issue #149](https://github.com/jsonnext/codemirror-json-schema/issues/149)). |
| **Read-only code & diffs** | **`shiki` 4.7.0** RSC (`codeToHast` + `hast-util-to-jsx-runtime`, **0 kB client JS**) + `@shikijs/transformers` (~4.6 kB gz); `@pierre/diffs` **1.7.2** for rich multi-file/side-by-side diffs | Shiki supports CSS variable theme tokens (`var(--code-*)`), `matchAlgorithm: 'v3'`, `:start`/`:end` line ranges, and JS regex engine (`createJavaScriptRegexEngine()`) when highlighting client-side ([transformers](https://shiki.style/packages/transformers), [theme colors](https://shiki.style/guide/theme-colors), [diff comparison](https://detentui.com/guides/react-diff-viewer)). |
| **Motion & transitions** | **`motion` 15.0.3** (`motion/react` via `m` + `<LazyMotion>`) wrapped in `<MotionConfig reducedMotion="user">` | Initial bundle ~5 kB (`m` + `LazyMotion`) + 24 kB (`domAnimation`) instead of full ~33 kB `motion` ([reduce bundle size](https://motion.dev/docs/react-reduce-bundle-size)). Respects WCAG 2.3.3 (`prefers-reduced-motion`). |
| **Metrics & charts** | Custom accessible SVG + `motion` bars inside **Widgets** (<3 kB); lazy-load **`recharts` 3.11.3** (Context Themes) **only** for **Mock Exam** analytics | Full Recharts 3.10–3.11 costs **161.2–173.4 kB min+gz**, ships CJS without an exports map, requires matching `react-is`, and cannot SSR a visible responsive chart without measured browser dimensions ([mrkeyoor review](https://mrkeyoor.com/libs/recharts/)). |
| **State & **Widget ↔ Tutor** sync** | Per-**Widget** pure deterministic reducer + **`zustand` 5.1.0** + **`zod` 4.6.7** discriminated unions over Intercept's OpenAI-compatible LithosAI tool stream | Zero `eval`, zero iframes, zero heavy CopilotKit/AG-UI runtime dependency. Inject bounded **Widget** snapshots (`~150–400 tokens`) into the **user turn suffix** (never mutating the static system prompt) to preserve LithosAI prompt caching. |
| **Widget catalogue** | **12 reusable parameterized Widget engines** driven by declarative JSON/MDX configs (covering all 5 **Exam Domains** & 6 **Exam Scenarios**) | Avoids building 50 brittle one-off components while preventing mismatched shoehorned visuals. |
| **Typography & obsidian palette** | **Instrument Serif** (400 / italic, `font-synthesis: none`) display + **Geist Sans** or **Inter** body + **JetBrains Mono** code/terminal; `#0d0f14` canvas, `#e8e5dd` primary ink, `#c5cad6` prose, `#f0d2a0` warm sand accent | Zero `#000`/`#fff` halation; every text token clears **WCAG 2.2 AA** AND **APCA Lc** targets (body prose `Lc -73 to -91`), and interactive control borders (`#616a80`) clear **WCAG 1.4.11** (≥3.15:1 on all obsidian surfaces). |

---

## 2. Pedagogical Blueprint: `shipped-it.dev` ("Diversified") Teardown & Cognitive Science

### 2.1 Verified Anatomy of `shipped-it.dev` ("Diversified")

Inspected directly from [`https://shipped-it.dev`](https://shipped-it.dev), [`https://shipped-it.dev/how-it-works`](https://shipped-it.dev/how-it-works), and [`https://shipped-it.dev/curriculum`](https://shipped-it.dev/curriculum) (note: individual lesson URLs such as `/learn/session.1_00_preview` redirect to Google sign-in at `/login`, mirroring Intercept's WorkOS AuthKit gate):

1. **Four-step active lesson cadence** ([homepage](https://shipped-it.dev)):
   - **Step 1 — Start with a real story:** Opens with a plain-English paradox question and a concrete scenario (e.g., *"Why can a profitable business still have less cash in the bank?"* — neighborhood clinic earning $18k profit with an unpaid $20k invoice). Never opens with abstract math or a wall of theory.
   - **Step 2 — Explore hands-on:** Minimal, focused interactive visual right beside the note — flip when the customer pays or move 3 sliders (discount rate, time horizon, cash flow) and watch derived metrics + a **plain-English consequence callout** update live (*"If you simply summed the checks without discounting at 8.00%, you would overpay by $32,899 (32.9% too high)"*).
   - **Step 3 — Slow down anytime ("I don't understand"):** One-tap control swaps dense notation for a **warm everyday analogy AND a simpler step-by-step visual breakdown** (e.g., *"The Neighborhood Coffee Shop Test"*: 4 numbered steps comparing 15% earned vs 9% funding cost) — crucial distinction: it simplifies the **left-pane visual**, not just the right-pane prose ([how-it-works](https://shipped-it.dev/how-it-works)).
   - **Step 4 — Short non-punitive practice check:** Immediately verifies intuition with a scenario-based question and clear feedback pointing straight back to the missed concept ([curriculum](https://shipped-it.dev/curriculum)).
2. **Paired Theory → Illustrations rhythm:** Many units pair a concept session with an `"A"` illustration/application session (e.g., *2. Income Statements* → *2A. Income Statements: Illustrations*), keeping a near-1:1 **Lesson ↔ Test** ratio (163 guided lessons, 136 short tests, 730 practice questions across 7 ordered courses).
3. **Explicit anti-positioning ("The Honesty Promise"):** Contrasts itself against *Generic AI Chat* (blank prompt box, ungrounded guesses, walls of text, no grading) and *YouTube + Notes* (passive, scattered, 200+ hours). The **Tutor** cites its exact source note and politely refuses out-of-scope questions instead of hallucinating ([homepage](https://shipped-it.dev)).

### 2.2 What to Adopt vs. Upgrade for Intercept (CCAR-F)

| `shipped-it.dev` Pattern | Adopt / Upgrade for Intercept |
| :--- | :--- |
| Plain-English opening question + concrete scenario | **Adopt & ground in the 6 Exam Scenarios.** Open every **Lesson** with a production incident/decision paradox (e.g., *"Your support agent passed every prompt test, yet refunded $40,000 against policy — why?"*), framed inside one of the 6 official CCAR-F **Exam Scenarios**. |
| Live consequence callout tied to widget knobs | **Adopt.** Every **Widget** renders a crisp 1–2 sentence *consequence readout* computed deterministically from current state (e.g., *"Unbounded `tool_result` growth fills 74% of the window; compaction triggers loss of the policy rule."*). |
| One-tap **"I don't understand"** → analogy + simpler visual | **Upgrade.** Implement as a first-class **`simplerViewActive`** toggle in the **Widget Engine Contract** (collapses noisy knobs to 1–2 core levers + renders a warm analogy card + notifies **Tutor** to match depth). Also allow **Tutor** to trigger `showSimplerView` automatically after repeated confusion. |
| "Honesty Promise" grounded answers | **Upgrade.** Ground **Tutor** in Intercept's local Anthropic docs RAG + Parallel live search fallback, showing clickable primary-source doc badges — and explicitly flagging CCAR-F exam nuances vs latest SDK changes. |
| Static multiple-choice check after a visual | **Upgrade.** Support both CCAR-F-faithful scenario MCQs/multi-response **Tests** AND **Widget-embedded Tests** (where the **Learner** fixes a broken `CLAUDE.md`, schema, or orchestration route directly in the left pane). |
| Always-visible beginner sliders | **Upgrade for senior engineers.** CCAR-F **Learners** are builders/architects, not zero-prerequisite finance beginners. Keep prose sharp, respectful, and technically precise — warm analogies stay behind *"I don't understand"* so experienced architects aren't patronized (*expertise reversal effect*, [ACM TOCE 2022](https://dl.acm.org/doi/10.1145/3483843)). |

### 2.3 Empirical Cognitive-Science Guardrails & Drop-Off Pitfalls

Interactive courseware routinely fails in predictable, well-documented ways:

1. **Active learning outperforms passive study — yet *feels* worse to Learners:** In a landmark meta-analysis of 225 STEM studies, Freeman et al. (2014, *PNAS*) found active learning boosted exam scores by **0.47 SD** (~6%) and made passive-lecture students **1.5× more likely to fail** (Freeman et al., 2014, *PNAS*, indexed via NIH/PubMed). Crucially, Deslauriers et al. (2019, *PNAS*) showed students in active classrooms **learned more while *feeling* like they learned less** because cognitive effort feels like failure — triggering early drop-off unless the UI explicitly normalizes that friction ([PNAS 2019](https://www.pnas.org/doi/full/10.1073/pnas.1821936116)). **UX implication:** Intercept's onboarding and **Test** feedback must explicitly celebrate productive struggle (non-punitive copy, *"Missed a trap the real exam loves — here's why"*).
2. **Self-paced mastery programs lift scores *but risk lower completion*:** Kulik, Kulik & Bangert-Drowns (1990, 108 controlled evaluations) confirmed strong mastery-learning exam gains (especially for weaker **Learners**), while warning that **self-paced mastery programs often *reduce* completion rates** due to pacing drift and task time ([SAGE 1990](https://journals.sagepub.com/doi/10.3102/00346543060002265)). Similarly, MOOC analyses by Justin Reich (*EDUCAUSE Review*, 2014) highlighted that raw attrition exceeds 90%, though learners stating explicit completion intent finish at higher (~22%) rates — intent and short finish lines matter. **UX implication:** Keep **Lessons** short and completable in 6–10 minutes, keep **Tests** at 3–5 questions, show explicit progress toward CCAR-F readiness (720/1000 target), and never lock navigation hard behind punitive retries (*"unlock all / jump ahead anytime"*, matching `shipped-it.dev`).
3. **The Split-Attention Effect (huge risk in a split-pane app!):** Ayres & Sweller (*Cambridge Handbook of Multimedia Learning*) and Kalyuga et al. (1999) show that separating interdependent text and visuals forces working memory to mentally stitch them together, spiking **extraneous cognitive load** ([Cambridge Press](https://www.cambridge.org/core/books/cambridge-handbook-of-multimedia-learning/splitattention-principle-in-multimedia-learning/194CBCD1A3C911116CCB5F403AC7E415), [ACM TOCE 2022](https://dl.acm.org/doi/10.1145/3483843)). **UX implication:** Never say *"look at the third node on the left"* in plain text — make inline **Lesson** references **interactive cross-link pills** that call `highlightNode` / `focusLineRange` on the left **Widget**, and place minimal value labels directly *on* the **Widget** nodes/bars.
4. **Too much interactivity & "seductive details" hurt comprehension:** A 2021 *Educational Psychology Review* synthesis notes that complex dragging mechanics, gratuitous 3D/animations, and decorative visual flair induce extraneous load and lower learning performance compared to **medium interactivity** (purposeful clicks, toggles, step buttons, focused sliders) ([Springer 2021](https://link.springer.com/article/10.1007/s10648-021-09624-7)). **UX implication:** Prefer crisp buttons, segmented toggles, steppers, and 1–3 high-leverage sliders over open-ended drag-and-drop canvas puzzles unless topology itself is the concept.
5. **Sequence Worked Examples → Faded Completion → Productive Failure strategically:**
   - **Renkl & Sweller's worked-example & fading effect** protects novices from blind search overload: show a complete working architecture, then fade out 1–2 missing choices (completion problem), then ask the **Learner** to solve independently (Sweller & Cooper / Renkl & Atkinson, synthesized in cognitive load literature, [ACM TOCE 2022](https://dl.acm.org/doi/10.1145/3483843)).
   - **Kapur's Productive Failure** yields superior transfer when learners wrestle briefly with a focused problem *before* consolidation — **provided** prior knowledge exists and consolidation follows promptly (Kapur, Productive Failure literature).
   - **Synthesis for Intercept's Lesson Arc:**
     1. *Hook* (30 sec): 1-question prediction / broken-system paradox (*micro Productive Failure*).
     2. *Explore* (3 min): Guided **Widget** with 2–3 curated steps + live consequence readout (*worked example + ladder of abstraction*).
     3. *Slow Down* (optional): One-tap *"I don't understand"* → warm analogy + simplified **Widget** view.
     4. *Break / Fix* (2 min): Faded completion goal inside the **Widget** (e.g., *"Fix the `CLAUDE.md` rule so tests stop skipping"*).
     5. *Test* (2–3 min): 3–5 CCAR-F-style scenario questions (with retrieval, interleaving, and spaced review queued in **Learner Memory**).

---

## 3. Interactive Technical Explainer UX Laws (Primary-Source Synthesis)

Synthesized directly from six gold-standard explainer traditions:

- **Bret Victor** ([*Explorable Explanations*](https://worrydream.com/ExplorableExplanations/), [*Up and Down the Ladder of Abstraction*](https://worrydream.com/LadderOfAbstraction/), [*Learnable Programming*](https://worrydream.com/LearnableProgramming/)):
  - Treat text as *"an environment to think in"*, not information to consume.
  - **Multiple linked representations** let the Learner watch how abstractions *"dance with one another"* — and **step down** from an aggregate chart to a single concrete execution trace (and back up).
  - **Honest simulation over fake curves:** Simulate the actual filter/protocol/state machine rather than drawing a canned diagram; let the **Learner** discover edge cases the author didn't spell out.
  - **Guide the conversation:** *"Most interactive widgets dump the user in a sandbox and say 'figure it out for yourself'. Those are not explanations."*
- **Bartosz Ciechanowski** ([`ciechanow.ski`](https://learn-ui.com/chapters/explaining/explorable-explanations)):
  - Open with a working model and a **one-line invitation to touch it** immediately. Introduce formal terminology *after* the **Learner** has felt the behavior.
- **Sam Rose (`samwho.dev`)** ([Patreon architecture post](https://www.patreon.com/samwho/posts/hello-world-83948030), [Buttondown interview](https://buttondown.com/blog/sam-rose), [Write That Blog](https://writethatblog.substack.com/p/sam-rose-on-technical-blogging), [Overcommitted Ep. 46](https://overcommitted.dev/interactive-computer-science-education-sam-rose-on-visual-learning-developer-teaching)):
  - **Build the full simulation first, then derive simplified lesson presets** by stripping controls and locking initial conditions — guarantees consistency and correctness.
  - **Never ship auto-looping animations without pause/scrub:** Readers naturally want to pause and rewind the exact transition frame; bind a timeline scrubber with labeled event markers.
  - **Include compact "goals" checklists and a visible failure tray** (e.g., dropped requests / rejected tool calls pile up visibly so failure feels concrete).
  - **Pitfall warning:** Cross-browser styling of native `<input type="range">` with colored tick markers is notoriously inconsistent — build custom accessible slider chrome (with hidden native input or Radix/ARIA slider primitives) rather than fighting browser shadow DOMs.
- **Josh W. Comeau** ([*How I Built My Blog*](https://www.joshwcomeau.com/blog/how-i-built-my-blog), [*Playgrounds with Sandpack*](https://www.joshwcomeau.com/react/next-level-playground), [*How To Learn Stuff Quickly*](https://www.joshwcomeau.com/blog/how-to-learn-stuff-quickly)):
  - **MDX-as-data:** Content stays declarative Markdown/data with typed **Widget** props, unlocking metadata extraction, curriculum indexing, and uniform theming.
  - **Extend working templates, avoid blank-canvas paralysis:** Give **Learners** a working (or subtly broken) CCAR-F config to sculpt rather than an empty editor.
  - **The "Tutorial Fade":** After guided walkthrough, offer a quick reset-and-rebuild challenge where the **Learner** reproduces the fix without scaffolding.
- **Brilliant.org** ([*How Brilliant teaches math*](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/)):
  - **Context-aware Tutor ("Koji"):** Sees the problem, on-screen interactive state, and prior attempts; can highlight part of a diagram or break down a step **without stealing the aha moment**. Support fades during independent **Test** practice.
  - **Timely feedback answers three questions:** *Where am I going? How am I doing? What should I try next?*
  - **Interleaving & spacing:** Mix related strategies (e.g., Hooks vs `CLAUDE.md` vs Subagent isolation) during review so **Learners** practice *choosing* the right mechanism, not parroting the lesson title.
- **Scrimba** ([*Scrims docs*](https://docs.scrimba.com/explain/scrims), [*How Scrimba came to be*](https://scrimba.com/articles/how-scrimba-came-to-be)):
  - **Event-sourced state over dead pixels.**
  - **Snapshot-grounded "Explain":** Captures exact open files, highlighted lines, lesson position, and narration so the explainer **reuses the exact variable names and values currently on screen** — never invents a disconnected toy example.

### The 10 UX Laws for Intercept Widgets

1. **Working model on frame 1:** Every **Lesson** loads with a live, SSR-safe, pre-populated **Widget** in a meaningful state — never a blank canvas, spinner wall, or "Click Start to Load."
2. **Real deterministic simulation, zero canned SVGs:** Every visual readout is derived from a pure TypeScript reducer matching CCAR-F semantics (no fake hardcoded states, no `eval()`).
3. **One headline question, ≤3 primary levers per step:** Progressive disclosure hides advanced knobs until later steps (*medium interactivity*, avoiding cognitive overload).
4. **Scrub, pause, and step — never auto-loop:** Every multi-turn agent trace exposes `Prev`, `Next`, `Play/Pause`, timeline scrubber, and event markers.
5. **Show consequences and failure trays:** When a **Learner** causes a loop, policy leak, or schema failure, render a concrete consequence sentence + inspectable failed-payload tray.
6. **Linked prose ↔ Widget pills:** Inline **Lesson** references are clickable buttons that highlight the exact node, edge, or line range in the left pane (eliminates split-attention).
7. **Always offer a 1-tap Reset and Presets:** Every **Widget** ships with a `Reset`, `"Load Broken State"`, and `"Load Reference Fix"` preset so experimentation is zero-fear.
8. ***"I don't understand"* simplifies BOTH panes:** Swaps jargon for an analogy card AND reduces the **Widget** to its core 1–2 lever view — never leaves a dense graph intimidating a stuck **Learner**.
9. **Grounded **Tutor** sees exact live state (and speaks in its names):** When the **Learner** asks *"why did this fail?"*, **Tutor** cites the exact node ID, hook matcher, line number, or JSON field on screen.
10. **Fade scaffolding in Tests:** Remove hints and "Show Fix" buttons in **Tests**; in **Mock Exam**, disable live **Tutor** hints and Widget mutations to match real 120-min CCAR-F exam conditions.

---

## 4. React 19 Production Widget Stack Evaluation (December 2026)

All versions, dependencies, bundle weights, and compatibility notes below were verified against npm / official release notes / documentation as of **December 2026**.

| Layer | Candidate (Latest Verified) | Bundle Size (min+gz) | React 19 & SSR | Dark Obsidian & A11y | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Split-pane layout** | **`react-resizable-panels` 4.27.5** (Dec 17, 2026, MIT, 0 deps) | **53.1 KiB** (168.5 KiB min) | Yes (`^18 \|\| ^19`); `elementRef` cleanup fixed in 4.27.1; cookie SSR `defaultLayout` | Full WAI-ARIA `role="separator"`, arrow/Home/End keys, `resizeTargetMinimumSize`, `Ctrl+M` keyboard tab move in `Workspace` | **Adopt** |
| **Node/agent graphs** | **`@xyflow/react` 13.1.0** (Dec 10, 2026, MIT, 4 deps incl. `zustand ^5.0.15`) | **87.5 KiB** (259.3 KiB min) | Yes (`>=18`); SSR via explicit node `width`/`height`/`handles` + `initialWidth`/`initialHeight` | Custom dark nodes via Tailwind/CSS vars; `nodesFocusable`, `edgesFocusable`, `ariaRole`, `ariaLabelConfig`, `aria-live="assertive"` | **Adopt** (only for topology Widgets; custom SVG for <6-node linear flows) |
| **Graph auto-layout** | **`@dagrejs/dagre`** (native JS) | **~15.8 kB** (~47.6 kB min) | Pure JS, SSR-safe | N/A (layout math only) | **Adopt** for trees/DAGs |
| **Graph auto-layout (alt)** | `elkjs` (Java→JS GWT port) | **150–390+ kB+** (500 kB–2+ MB min) | Async worker API | N/A | **Defer** (only if nested sub-flows with cross-boundary edges break Dagre) |
| **Animations & steppers** | **`motion` 15.0.3** (Dec 15, 2026, MIT) | **~5 kB** (`m`+`LazyMotion`) + **24 kB** (`domAnimation`) / **38 kB** (`domMax`); full `motion` ~33 kB | Yes (`^18 \|\| ^19`); v15 adds SVG `style` writes, `inert` on exiting nodes, `domDrag` split | `<MotionConfig reducedMotion="user">` + `useReducedMotion()` (WCAG 2.3.3) | **Adopt** (`m` + `LazyMotion` strict) |
| **Read-only syntax highlight** | **`shiki` 4.7.0** (Dec 2026, MIT) + `@shikijs/transformers` | **0 kB client JS** via RSC (`codeToHast`); client JS engine avoids WASM; transformers ~4.6 kB gz | RSC Node runtime great; **avoid Edge Runtime** (dynamic lazy imports) | Arbitrary `var(--code-*)` CSS vars in custom theme; diff/highlight/focus/word/error transformers (`matchAlgorithm: 'v3'`) | **Adopt** (RSC primary + `shiki/core` JS regex engine if client dynamic) |
| **Read-only rich diffs** | **`@pierre/diffs` 1.7.2** (Nov 26, 2026, Apache-2.0) | Moderate (lazy-loaded per Widget; Shiki + optional workers) | Yes (`18.3.1 \|\| 19`) | Built-in Shiki themes + CSS vars inside shadow root; split/unified; folds unchanged lines | **Adopt** (optional lazy chunk for `prompt-output-comparator` & `claude-config-cascade`) |
| **Read-only diff (alt)** | `react-diff-viewer-continued` 4.4.0 | Smaller, bring-your-own highlighter | Yes | Emotion styling (avoid if keeping pure Tailwind/CSS tokens) | Fallback only |
| **Editable code / JSON** | **`@codemirror/view` 6.44.3** (Dec 10, 2026, MIT) + extensions | **~157 kB** (~470 kB min) incl. Python/JSON/lint/find | Imperative view mounted via `useEffect` ref (cleanup `view.destroy()` for React 19 Strict Mode!) | `EditorView.theme()` reads live CSS vars; mobile-friendly, accessible, bidi-safe | **Adopt** (lazy-loaded ONLY in editor Widgets) |
| **Editable code (alt)** | `monaco-editor` 0.58.0 (Nov 23, 2026, MIT) | **~704 kB** (~2.7 MB min) + **1.2 MB** JSON mode + 2 workers | Needs worker setup; `@monaco-editor/react` 4.7.0 loads CDN by default | Heavy on mobile; desktop IDE look | **Reject** (4.5× heavier, overkill for config/schema editing) |
| **JSON Schema lint** | Custom `@codemirror/lint` + **`zod` 4.6.7** (`z.fromJSONSchema()`) / Ajv | **~2 kB gz** (`zod` core) vs **+280 kB** (`codemirror-json-schema` YAML parser bloat) | Pure TS | Full inline diagnostic squiggles + accessible error panel | **Adopt custom** (reject `codemirror-json-schema` until YAML is lazy-loaded, [#149](https://github.com/jsonnext/codemirror-json-schema/issues/149)) |
| **Widget state & validation** | **`zustand` 5.1.0** (0 deps) + **`zod` 4.6.7** (MIT, 0 deps) | **~3 kB** (`zustand`) + **~2 kB** (`zod` core) | Yes (React 19 external store safe) | Pure data layer | **Adopt** (pin exact versions; note Sept 2026 Zod repo incident below) |
| **Charts / token meters** | Custom accessible SVG + `motion` inside Widgets; **`recharts` 3.11.3** (Nov 29, 2026, MIT) only on analytics pages | Custom **<3 kB** vs Recharts **161.2–173.4 kB** (588 kB min) | Recharts needs matching `react-is`; `ResponsiveContainer` **cannot SSR visible chart** without fixed dims | Recharts 3.11 adds Context **Themes** + Alt/Ctrl/Meta arrow a11y fix | **Hybrid** (custom SVG in Widgets; lazy Recharts in **Mock Exam** analytics) |

**Sources:** [react-resizable-panels](https://github.com/bvaughn/react-resizable-panels/releases), [npm spec](https://javascriptlibraries.com/package/react-resizable-panels), [@xyflow/react npm](https://www.npmjs.com/package/@xyflow/react), [React Flow SSR](https://reactflow.dev/learn/advanced-use/ssr-ssg-configuration), [React Flow layouting](https://reactflow.dev/learn/layouting/layouting), [motion 15.0.3 notes](https://www.issoh.co.jp/tech/details/3016/), [motion bundle docs](https://motion.dev/docs/react-reduce-bundle-size), [shiki releases](https://github.com/shikijs/shiki/releases), [shiki bundles](https://shiki.style/guide/bundles), [shiki next.js](https://shiki.style/packages/next), [CodeMirror vs Monaco](https://zairalabs.ai/guide/compare/codemirror-vs-monaco-editor), [CodeMirror benchmark](https://git.stroblme.de/Fluksio/app/commit/87e750c776bd18a4fe734f963d497be79037d5a9), [codemirror-json-schema #149](https://github.com/jsonnext/codemirror-json-schema/issues/149), [diff viewers](https://detentui.com/guides/react-diff-viewer), [recharts releases](https://github.com/recharts/recharts/releases/tag/v3.11.3), [recharts review](https://mrkeyoor.com/libs/recharts/), [zustand npm](https://www.npmjs.com/package/zustand), [zod releases](https://github.com/colinhacks/zod/releases).

### 4.1 Key Version-Specific Migration & Safety Traps

- **`react-resizable-panels` v4 breaking renames:** `PanelGroup` → `Group`, `PanelResizeHandle` → `Separator`, `direction` → `orientation`; every `Panel` and `Separator` must be a **direct DOM child** of `Group` (wrapping in a `<div>` breaks layout math) ([releases](https://github.com/bvaughn/react-resizable-panels/releases), [README](https://github.com/bvaughn/react-resizable-panels)). Use `onLayoutChanged` (pointer release) rather than `onLayoutChange` (every drag frame) when writing the layout cookie, and `resizePreviewMode="separator"` if complex `@xyflow/react` canvases jitter during drag!
- **`@xyflow/react` v12/v13 `width`/`height` semantic shift:** Since v12, `node.width`/`node.height` act as **fixed inline styles**, while dynamically measured sizes live in `node.measured.width`/`node.measured.height`. For SSR without layout jump, pass `initialWidth`/`initialHeight` plus explicit `handles` coordinates ([migrate to v12](https://reactflow.dev/learn/troubleshooting/migrate-to-v12), [SSR docs](https://reactflow.dev/learn/advanced-use/ssr-ssg-configuration)).
- **`motion` v15 `inert` & SVG `style` change:** Exiting elements inside `AnimatePresence` now receive the HTML `inert` attribute (automated tests clicking exiting buttons will fail), and SVG transform properties write to `style` rather than attributes ([v15 changelog analysis](https://www.issoh.co.jp/tech/details/3016/)). Also prefer `import { m } from "motion/react"` inside `<LazyMotion strict features={domAnimation}>`.
- **Bundle-splitting policy:** Route-level initial JS for a **Lesson** page should load **only** the shell (`react-resizable-panels` + `m`/`LazyMotion` + `zustand` + `zod` + active **Widget** engine chunk via dynamic import). Heavy engines (`@xyflow/react`, `@codemirror/view`, `@pierre/diffs`, `recharts`) must **never** enter the global layout chunk.
- **Note on `zod` 4.6.x supply-chain hygiene:** Six malicious commits were pushed to `colinhacks/zod` `main` on Sept 21, 2026 via a compromised credential and reverted the same day before `v4.6.6`/`v4.6.7` (signed commits) ([latest.md / Zod releases](https://latest.md/zod), [GitHub releases](https://github.com/colinhacks/zod/releases)). Pin exact versions with a committed lockfile and inspect provenance on upgrades.
- **Note on `shiki` client dynamic highlighting:** For read-only code in **Lessons**, pre-highlight on the server (0 kB client JS). Only if a **Widget** needs live keystroke highlighting outside CodeMirror, import `shiki/core` + `createJavaScriptRegexEngine()` + only the 3–5 needed grammars (`json`, `yaml`, `markdown`, `typescript`, `bash`) — never import `shiki/bundle/full` (1.2 MB gz) or `shiki/bundle/web` (695 kB gz) ([Shiki bundles](https://shiki.style/guide/bundles)).

---

## 5. Widget Engine Contract & Bidirectional Widget ↔ Tutor Sync

### 5.1 Transport Protocol Choice

| Option | Strengths | Why Chosen / Rejected for Intercept |
| :--- | :--- | :--- |
| **CopilotKit + AG-UI protocol** | Standardized 16-event SSE wire format, `useFrontendTool`, two-way `agent.state` ([CopilotKit docs](https://docs.copilotkit.ai/ag2/frontend-tools), [AG-UI](https://docs.ag-ui.com/concepts/tools)) | **Reject for v1.** Adds an extra runtime abstraction layer and opinionated chat UI components that fight Intercept's custom Obsidian **Lesson/Tutor** shell, local VPS persistence, and direct LithosAI OpenAI-compatible client control. |
| **Vercel AI SDK (`useChat` + `onToolCall` + `addToolOutput`)** | Clean typed client-side tool lifecycle; `sendAutomaticallyWhen` ([AI SDK docs](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-with-tool-calling)) | **Reference pattern only** (optional if ticket #13 chooses AI SDK). Note two subtle footguns from official docs: always guard `if (toolCall.dynamic)` for TypeScript narrowing, and **never `await addToolOutput()` inside `onToolCall`** (deadlocks the loop) ([troubleshooting](https://ai-sdk.dev/docs/troubleshooting/tool-invocation-missing-result)). |
| **TanStack AI Client Tools** | Clean `.client()` pause/resume interrupt wire ([TanStack AI docs](https://tanstack.com/ai/latest/docs/tools/client-tools)) | Nice reference; couples to TanStack AI beta ecosystem. |
| **Intercept-Native Zod Contract (Recommended)** | Framework-agnostic TypeScript interfaces + Zod v4 discriminated unions directly over LithosAI `/v1/chat/completions` OpenAI-compatible tool calls + SSE | **Adopt.** Zero vendor lock-in, works identically with raw OpenAI SDK or AI SDK, trivially unit-testable, enforces strict allowlists per **Widget** engine, and gives total control over **prompt-cache preservation**. |

### 5.2 Conceptual TypeScript Contract

> Conceptual architecture contract (not throwaway prototype code) designed to live in a shared isomorphic package (`packages/widget-contract` or `src/widgets/contract.ts`) imported by both browser **Widgets** and server **Tutor**/grading routes.

```ts
import type { z } from "zod";

export type WidgetMode = "lesson" | "test" | "mock-exam" | "review";

/** Pure, deterministic simulation engine registered per Widget kind. */
export interface WidgetEngine<
  TConfigSchema extends z.ZodTypeAny,
  TState,
  TAction extends { type: string },
  TCommandSchema extends z.ZodTypeAny,
> {
  kind: WidgetEngineKind;                 // e.g. "orchestration-graph-lab"
  configSchema: TConfigSchema;            // Validates MDX/DB lesson config at build & runtime
  commandSchema: TCommandSchema;          // Discriminated union of safe Tutor -> Widget actions

  /** Initial deterministic state from validated config + optional preset ID. */
  init(config: z.infer<TConfigSchema>, presetId?: string): TState;

  /** Pure reducer — NO side effects, NO eval(), NO network calls. Reused server-side to grade Tests! */
  reduce(state: TState, action: TAction, config: z.infer<TConfigSchema>): TState;

  /** Executes a validated Tutor command; returns next state + human-readable undo summary. */
  applyTutorCommand(
    state: TState,
    cmd: z.infer<TCommandSchema>,
    config: z.infer<TConfigSchema>,
  ): { nextState: TState; label: string; applied: boolean; reason?: string };

  /** Bounded, cache-friendly summary sent to Kimi K3.1 Pro (target: 150–400 tokens). */
  serializeForTutor(
    state: TState,
    config: z.infer<TConfigSchema>,
    mode: WidgetMode,
  ): WidgetStateSnapshot;

  /** Server-safe deterministic evaluator for Test-mode embedded Widgets. */
  evaluateGoal?(
    state: TState,
    goalSpec: unknown,
    config: z.infer<TConfigSchema>,
  ): { passed: boolean; score: number; diagnostics: string[] };

  /** Textual fallback summary for screen readers & `aria-live` announcements. */
  describeForA11y(state: TState, config: z.infer<TConfigSchema>): string;
}

/** Bounded JSON snapshot attached to the Tutor turn — NEVER embeds raw DOM or full editor dumps blindly. */
export interface WidgetStateSnapshot {
  widgetId: string;
  engineKind: WidgetEngineKind;
  mode: WidgetMode;
  stepIndex: number;
  totalSteps: number;
  activePreset: string | null;
  simplerViewActive: boolean;
  /** Semantic summary using exact labels visible on screen (Scrimba/Koji rule). */
  summary: string;
  /** Exact metrics currently displayed (e.g., { contextUsedPct: 74, loopCount: 6 }). */
  metrics: Record<string, number | string | boolean>;
  /** Active faults/violations triggered by Learner actions. */
  brokenInvariants: Array<{ code: string; targetId?: string; message: string }>;
  /** Diff from initial preset so Tutor sees *what the Learner changed*. */
  diffFromInitial: Array<{ field: string; from: string; to: string }>;
  /** Optional line range or node/edge ID currently selected/highlighted by Learner. */
  focusTarget?: { kind: "node" | "edge" | "lines" | "step"; id: string; snippet?: string };
  /** Ring buffer of last 5 semantic Learner actions (deduplicated!). */
  recentActions: Array<{ type: string; target?: string; atMs: number }>;
  /** Server-enforced coaching policy; answer keys are NEVER serialized to client in Test/Mock Exam. */
  tutorPolicy: "full-coaching" | "socratic-only" | "disabled";
}
```

### 5.3 Safe **Tutor → Widget** Command Allowlist

Every **Tutor** UI tool call maps to one strict Zod-validated discriminated union member — **never** free-form CSS, arbitrary DOM mutation, or code execution:

```ts
// Core universal commands (each engine optionally narrows target IDs / enums)
type BaseTutorCommand =
  | { type: "highlightNode"; nodeId: string; tone?: "sand" | "amber" | "coral" | "emerald"; note?: string }
  | { type: "focusLineRange"; fileId: string; startLine: number; endLine: number; note?: string }
  | { type: "loadPreset"; presetId: string }
  | { type: "setStep"; stepIndex: number }
  | { type: "resetToBrokenState"; reason: string }
  | { type: "showSimplerView"; enabled: boolean; analogyId?: string }
  | { type: "applyConfigPatch"; patch: Record<string, string | number | boolean> } // re-validated per engine schema!
  | { type: "setComparisonMode"; enabled: boolean; leftPresetId?: string; rightPresetId?: string };
```

**Five mandatory runtime safety guardrails:**

1. **Double validation:** Validate `cmd` against the engine's Zod schema **AND** verify referenced IDs (`nodeId`, `fileId`, `presetId`, `startLine <= endLine`) exist in the active **Widget** config. Reject unknown IDs cleanly and return `{ applied: false, reason: "Unknown nodeId 'refund_v2'" }` to the model as the tool result (mirrors AI SDK / AG-UI tool error recovery).
2. **Attributed & undoable:** Every **Tutor**-driven mutation pushes onto the **Widget**'s undo stack and renders a subtle obsidian-sand toast/badge: *"Tutor loaded 'Infinite Loop' preset · [Undo]"* — the **Learner** stays in charge of their workspace.
3. **Never silently alter graded Test state:** In `test` mode, `applyConfigPatch` and `loadPreset` are **blocked** (only `highlightNode` / `focusLineRange` if Socratic hint requested). In `mock-exam` mode, **all** **Tutor** commands and **Widget** hints are disabled server-side.
4. **Prompt-cache protection (huge cost win for Kimi K3.1 Pro!):** **Never** interpolate `WidgetStateSnapshot` into the static system prompt! Keep the system prompt + tool definitions frozen across turns, and append the serialized `WidgetStateSnapshot` as a structured XML/JSON context block right before the latest **user message** (or return it via an on-demand `read_widget_state` tool). This preserves prefix-cache hits on LithosAI.
5. **No keystroke/drag LLM spam:** Debounce internal state snapshots locally in Zustand. Only transmit `WidgetStateSnapshot` when the **Learner** explicitly sends a message, presses *"Explain this state"*, clicks *"I don't understand"*, or submits a **Test** step.

### 5.4 Test-Mode Embedding & Server-Side Verification

Because every **Widget** engine uses a **pure, deterministic `reduce()` and `evaluateGoal()`** with zero DOM dependencies:

- **3 interactive Test formats** complement CCAR-F-style scenario MCQs:
  1. **`configure-to-pass`**: Fix a broken `CLAUDE.md`, `PreToolUse` hook, tool description JSON, or context-budget rule so all scenario invariants turn green.
  2. **`diagnose-and-highlight`**: Click the exact node, line, or turn in a trace where a silent failure originated (e.g., an unpruned `tool_result` or missing `stop_reason` guard).
  3. **`predict-then-run`**: Lock in a prediction (*"What happens on Turn 4 when `tool_choice: 'any'` is paired with a validator retry?"*) *before* the **Widget** animates the deterministic run.
- **Anti-cheat integrity:** The client sends only the **Learner**'s final action/config payload; the server imports the **same pure `WidgetEngine` reducer**, re-runs `evaluateGoal()` against hidden test vectors/answer keys, records mastery evidence into **Learner Memory**, and returns structured diagnostics.

### 5.5 Keyboard Shortcuts & Pane Focus Architecture

| Shortcut | Action | Standard / Rationale |
| :--- | :--- | :--- |
| `⌘K` / `Ctrl+K` | Open minimal obsidian command palette (jump to **Topic**, **Lesson**, **Widget** preset, docs search) | Pi Field Guide keycap hint aesthetic |
| `F6` | Cycle focus across top nav → **Widget** pane → **Separator** → **Lesson/Tutor** pane | [WAI-ARIA Window Splitter pattern](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter) |
| `[` / `]` | Previous / Next step inside active **Widget** stepper | Low-friction scrubbing (Sam Rose rule) |
| `Space` | Play / Pause simulation trace (when **Widget** canvas focused, *not* inside inputs/editors!) | Video-like expectation (guard against React Flow `panActivationKeyCode` clash — remap React Flow pan key if needed!) |
| `R` | Reset **Widget** to active step's starting preset (confirm if unsaved edits in CodeMirror) | Zero-fear experimentation |
| `Shift+?` | Toggle *"I don't understand"* simpler view + warm analogy | One-keystroke de-escalation |
| `⌘\` / `Ctrl+\` | Toggle **Tutor** / **Lesson** pane collapse (or switch tab on mobile) | Full-width inspection for wide graphs/diffs |
| `Esc` | Clear node/line selection, dismiss popovers, or close **Tutor** overlay | Predictable escape hatch |

---

## 6. Flagship Widget Catalogue (12 Reusable Parameterized Engines)

Official **CCAR-F v1.2** blueprint spans **5 Exam Domains** (totaling 100%, 60 scenario questions in 120 min, 720/1000 passing score) and **6 Exam Scenarios** (canonical domain/task breakdown owned by sibling research ticket [#2](https://github.com/SiddharthMuramkar/intercept/issues/2)):
- **Domain 1 — Agentic Architecture & Orchestration (27%)**
- **Domain 2 — Tool Design & MCP Integration (18%)**
- **Domain 3 — Claude Code Configuration & Workflows (20%)**
- **Domain 4 — Prompt Engineering & Structured Output (20%)**
- **Domain 5 — Context Management & Reliability (15%)**

> **Anti-shoehorn rule:** Parameterize by **underlying computational mechanism**, never force a concept into the wrong visual skin. If a **Lesson** only tests a single slider (e.g., TTL vs cache hit math), hide unrelated panels rather than rendering a cluttered kitchen-sink simulator.

| # | Engine ID | Core Libraries | Mechanism & Primary Levers (≤3 visible/step) | "Simpler View" Adapter | Test-Mode Embedding | CCAR-F Domains & Exam Scenarios |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `agent-loop-stepper` | Custom SVG + `motion` + Shiki (RSC traces) | Deterministic turn-by-turn agent loop (`stop_reason`: `tool_use` / `end_turn` / `max_tokens`), `tool_result` inspection, max-turn cap, loop-breaker toggle, failure tray | 3-box cartoon strip (*Ask → Do Tool → Check Done*) with single Next button | `diagnose-and-highlight` (click turn where loop went rogue) + `predict-then-run` | **D1 (27%)**, D5 · Customer Support, Multi-Agent Research, Dev Productivity |
| **2** | `orchestration-graph-lab` | `@xyflow/react` 13.1 + `@dagrejs/dagre` + `motion` | Compare Coordinator/Router vs Subagent Delegation vs Handoff vs Deterministic Workflow; toggle shared vs isolated context, inspect fan-out/fan-in edges & latency | Collapses to 2–3 large nodes with plain-English handoff arrow labels | `configure-to-pass` (route task to isolated subagent / remove cycle) + `diagnose-and-highlight` | **D1 (27%)**, D2 · Multi-Agent Research, Customer Support |
| **3** | `hook-lifecycle-sandbox` | Custom timeline SVG + Shiki + `motion` | Agent SDK & Claude Code lifecycle (`SessionStart` → `PreToolUse` → Tool → `PostToolUse` → `Stop`); toggle programmatic hooks (`allow` / `deny` / `modify`) vs soft `CLAUDE.md` prompt instructions; watch policy attacks run | Single conveyor-belt gate (*"Prompt asks nicely vs Hook locks the door"*) | `configure-to-pass` (attach deterministic `PreToolUse` guard blocking refunds >$500 or `rm -rf`) | **D1 (27%)**, **D3 (20%)** · Customer Support, Code Gen, CI/CD |
| **4** | `tool-schema-workbench` | `@codemirror/view` 6.44 + custom `@codemirror/lint` + `zod` 4.6 | Edit tool descriptions & JSON params; toggle `tool_choice` (`auto`/`any`/`tool`); run sample user intents to observe routing ambiguity + structured `is_error` recovery payloads | Visual menu-card analogy (*vague menu item vs exact order ticket*) with 2 toggleable fixes | `configure-to-pass` (fix ambiguous description/schema so 5 test intents route correctly) | **D2 (18%)**, D4 · Customer Support, Dev Productivity, Structured Extraction |
| **5** | `mcp-protocol-inspector` | Custom sequence diagram SVG + Shiki JSON-RPC | Host ↔ Client ↔ Server flow across **Tools**, **Resources**, and **Prompts**; toggle transport/auth scope, server failure, stale resource, or oversized payload | Side-by-side "USB-C plug" analogy showing *action (Tool)* vs *file (Resource)* vs *template (Prompt)* | `diagnose-and-highlight` (pick right MCP primitive or spot scope/error leak) | **D2 (18%)**, D5 · Dev Productivity, Code Gen, Multi-Agent Research |
| **6** | `claude-config-cascade` | Terminal file tree (`├─`/`└─`) + `@codemirror/view` + `@pierre/diffs` | Multi-tier `CLAUDE.md` inheritance (managed → user → project → subdir), path-scoped `.claude/rules/`, slash commands, Skills, Plan Mode toggle; live **effective merged prompt** preview | Layered transparency-sheet stack showing which rule wins for `src/payments/foo.ts` | `configure-to-pass` (place rule in right tier/glob so monorepo teams don't pollute context) | **D3 (20%)** · Code Gen, Dev Productivity |
| **7** | `ci-pipeline-simulator` | Terminal chrome + Shiki ANSI/JSON + `motion` | Headless `claude -p` CI/CD stage builder; configure `--allowedTools`, `--max-turns`, `--output-format json`, exit-code handling, PR comment posting, secret/write isolation | 3-stage traffic-light pipeline (*Trigger → Sandboxed Review → Gate*) | `configure-to-pass` (lock CI permissions & parse structured JSON output cleanly) | **D3 (20%)**, D5 · Claude Code in CI/CD, Code Gen |
| **8** | `prompt-output-comparator` | `@pierre/diffs` 1.7 (or RSC Shiki diff) + custom score matrix | Compare Prompt A vs Prompt B across golden eval cases; toggle explicit criteria, XML delimiters, few-shot examples, grounding instructions; view deterministic pass/fail matrix & regression tags | Highlights only the 1–2 changed phrases and shows *"Before: guessed · After: cited"* | `diagnose-and-highlight` / `configure-to-pass` (choose prompt patch fixing failure without breaking Case 3) | **D4 (20%)** · Structured Data Extraction, Customer Support, CI/CD |
| **9** | `schema-retry-pipeline` | Custom horizontal flow SVG + `@codemirror/view` + `zod` 4.6 | Document → Extraction → JSON Schema validation → **Error-feedback retry loop** → Verified / Escalate; toggle strict schema, `maxRetries`, semantic vs syntactic validator, nullable fields | Assembly-line inspector with a single red/green stamp and retry counter | `predict-then-run` + `configure-to-pass` (handle missing invoice field via `null` instead of hallucination) | **D4 (20%)**, D5 · Structured Data Extraction |
| **10** | `batch-vs-realtime-calculator` | Custom accessible SVG stacked bars + custom sliders | Request volume, input/output tokens, **prompt cache hit rate**, TTL, and **Message Batches API** async queue sliders; live cost, throughput, and SLA violation readout (with `tabular-nums`) | 2-lane highway visual (*Express Lane = sync, Cargo Freight = Batch 50% off*) | `configure-to-pass` (meet SLA + budget constraint across mixed workload tiers) | **D4 (20%)**, **D5 (15%)** · Structured Data Extraction, Dev Productivity |
| **11** | `context-window-budgeter` | Custom stacked horizontal bar SVG + `motion` + lost-in-middle heatmap | Live token allocation across system prompt, `CLAUDE.md`, tool defs, chat history, verbose `tool_result`, RAG chunks, output reserve; toggle pruning, subagent isolation, persistent facts block, placement | Backpack-packing bar (*"Every noisy log pushes out the rule you need"*) | `configure-to-pass` (bring window under threshold while retaining policy rule recall) | **D5 (15%)**, D1 · Multi-Agent Research, Customer Support, Code Gen |
| **12** | `reliability-escalation-router` | Custom decision-matrix SVG + `@xyflow/react` mini-branch + Shiki citation chips | Confidence threshold, policy-breach triggers, error propagation mode (fail-open vs fail-closed vs fallback), source-attribution checker; replay edge-case tickets | Simple 3-bin sorter (*Auto-answer / Double-check / Page human*) | `configure-to-pass` + `predict-then-run` (route high-risk disputes with verified context handoff) | **D5 (15%)**, D1 · Customer Support, Multi-Agent Research |

**Reuse leverage:** Declaring scenario presets, copy, broken invariants, and `evaluateGoal` specs as typed JSON/MDX configs turns these **12 engines** into **45–70+ distinct Lesson & Test Widgets** across all 6 **Exam Scenarios** with zero copy-pasted components.

---

## 7. Pi Field Guide-Inspired Design Token Spec (Obsidian + Warm Sand)

The **Pi Field Guide** reference aesthetic emphasizes calm, tactile terminal craftsmanship — near-black obsidian canvas, elevated charcoal slate surfaces with crisp 1px borders, serif editorial display headlines, warm cream-gold (`sand`) primary accents, muted emerald/teal/amber status tokens, subtle macOS traffic dots, tree connectors (`├─`, `└─`), keycap hints (`⌘K`), and **zero neon slop**. (Notably, Pi's own theme engine explicitly enforces **≥4.5:1** contrast for body text against dark panels per `pi.dev` documentation.)

### 7.1 Dark-Mode Optical Science (Why Not Pure `#000000` / `#FFFFFF`)

- Pure `#FFFFFF` on `#000000` creates a **21:1** extreme that induces **halation** (light bleeding around edges, especially for users with astigmatism) and visual fatigue (Nielsen Norman Group dark-mode findings & dark-mode optical contrast guidance).
- **WCAG 2.2** relative luminance math overrates light-on-dark readability, whereas **APCA** (WCAG 3 draft, W3 `0.0.98G-4g`) measures perceptual **Lc** accounting for polarity — recommending **`|Lc| ≥ 75`** for fluent body prose and **`|Lc| ≥ 45–60`** for large headings/UI labels (APCA contrast documentation at `apcacontrast.com`). Every token below is **mathematically verified** against *both* standards.

### 7.2 Color Tokens & Verified Contrast Matrix

Calculated via exact sRGB WCAG 2.x luminance ratio and APCA W3 `0.0.98G-4g` formula across all four obsidian elevation tiers:

| Token | Hex | Role | vs `canvas` (`#0d0f14`) | vs `surface` (`#13161e`) | vs `elevated` (`#181c26`) | vs `terminal` (`#0b0d12`) | Pass Status |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `--bg-canvas` | `#0d0f14` | App shell backdrop | — | — | — | — | Obsidian base (no `#000` halation) |
| `--bg-surface` | `#13161e` | Cards, right pane, **Widget** frame | — | — | — | — | Subtle 1-step elevation |
| `--bg-elevated` | `#181c26` | Popovers, active nodes, hover rows, keycaps | — | — | — | — | Clear layering without drop-shadow soup |
| `--bg-terminal` | `#0b0d12` | Code editors, CLI mockups, Shiki `<pre>` | — | — | — | — | Inset terminal cavity |
| `--ink-primary` | `#e8e5dd` | Display serif headlines, active titles | **15.23:1** (`Lc -91`) | **14.37:1** (`Lc -90`) | **13.53:1** (`Lc -89`) | **15.44:1** (`Lc -91`) | AAA + APCA ideal (warm, zero glare) |
| `--ink-secondary` | `#c5cad6` | Fluent **Lesson** / **Tutor** body prose | **11.68:1** (`Lc -74`) | **11.02:1** (`Lc -73`) | **10.38:1** (`Lc -73`) | **11.84:1** (`Lc -74`) | AAA + APCA fluent reading tier |
| `--ink-muted` | `#969db0` | Eyebrows, captions, timestamps, tree glyphs | **7.07:1** (`Lc -49`) | **6.67:1** (`Lc -48`) | **6.28:1** (`Lc -48`) | **7.17:1** (`Lc -49`) | AA+ (use ≥13px for prose; captions OK) |
| `--ink-disabled` | `#6f7688` | Disabled controls / decorative comments only | 4.22:1 (`Lc -30`) | 3.98:1 (`Lc -29`) | 3.75:1 (`Lc -29`) | 4.28:1 (`Lc -30`) | **Decorative / disabled ONLY** (fails 4.5:1) |
| `--accent-sand` | `#f0d2a0` | Primary CTAs, brand badge, active cursor/node | **13.17:1** (`Lc -81`) | **12.43:1** (`Lc -81`) | **11.70:1** (`Lc -80`) | **13.36:1** (`Lc -81`) | AAA + signature warm cream-gold |
| `--accent-sand-hover` | `#f6dfb8` | Hover state of sand text/CTA | **14.76:1** (`Lc -89`) | **13.92:1** (`Lc -88`) | **13.11:1** (`Lc -87`) | **14.96:1** (`Lc -89`) | AAA |
| `--accent-sand-dim` | `#d1b380` | Secondary sand labels, active line border | **9.56:1** (`Lc -63`) | **9.02:1** (`Lc -63`) | **8.49:1** (`Lc -62`) | **9.69:1** (`Lc -63`) | AAA |
| `--ink-on-sand` | `#0d0f14` | Text inside filled `--accent-sand` buttons | — | — | — | — | **13.17:1** (`Lc 82`) on `#f0d2a0`! |
| `--status-emerald` | `#72cca0` | Passed, valid schema, cache hit, hook `allow` | **9.91:1** (`Lc -65`) | **9.35:1** (`Lc -65`) | **8.81:1** (`Lc -64`) | **10.05:1** (`Lc -65`) | AAA (always pair with `✓` icon/label) |
| `--status-teal` | `#64c2be` | MCP primitive, SDK hook, info callout | **9.13:1** (`Lc -61`) | **8.61:1** (`Lc -60`) | **8.11:1** (`Lc -60`) | **9.26:1** (`Lc -61`) | AAA |
| `--status-amber` | `#e8b96a` | Retry, warning, guardrail escalation | **10.57:1** (`Lc -69`) | **9.97:1** (`Lc -68`) | **9.39:1** (`Lc -67`) | **10.72:1** (`Lc -69`) | AAA |
| `--status-coral` | `#e5887e` | Error, schema fail, infinite loop, anti-pattern | **7.44:1** (`Lc -51`) | **7.02:1** (`Lc -51`) | **6.61:1** (`Lc -50`) | **7.55:1** (`Lc -52`) | AA+ / AAA on canvas |
| `--status-cobalt` | `#89afe6` | Primary-source doc citations, external links | **8.52:1** (`Lc -57`) | **8.04:1** (`Lc -57`) | **7.57:1** (`Lc -56`) | **8.64:1** (`Lc -58`) | AAA |
| `--border-subtle` | `#202532` | Decorative 1px card outline | 1.25:1 | 1.18:1 | 1.11:1 | 1.27:1 | **Decorative only** (do not use for inputs) |
| `--border-default` | `#2d3445` | Pane divider & terminal chrome rule | 1.54:1 | 1.45:1 | 1.37:1 | 1.56:1 | Subtle structure |
| `--border-interactive` | `#616a80` | Resting inputs, checkboxes, unfocused sliders | **3.54:1** | **3.34:1** | **3.15:1** | **3.59:1** | **Passes WCAG 1.4.11 (≥3:1) everywhere!** |
| `--focus-ring` | `#f0d2a0` | `2px solid` `:focus-visible` (`offset: 2px`) | **13.17:1** | **12.43:1** | **11.70:1** | **13.36:1** | Exceeds WCAG 2.4.11 / 2.4.13 guidance |

> **Color-blindness safety:** Never encode pass/fail/warning purely via emerald/amber/coral hue. Always pair status colors with distinct shapes/prefixes (`✓ Pass`, `! Retry`, `× Blocked`, `→ Route`) and crisp border-left accents.

### 7.3 Typography Pairing (Verified Font Specs & Caveats)

| Role | Recommended Font | Key Primary-Source Facts & Dark-Mode Rationale |
| :--- | :--- | :--- |
| **Display Serif** (H1/H2, Topic/Lesson titles) | **`Instrument Serif`** (Regular `400` + Italic `400`) — *Alt:* **`Newsreader`** (variable `opsz 6–72`, weights `200–800`) | **Instrument Serif** is condensed (**73% width** of Inter, `5.970 em` vs `8.177 em`!), so large editorial titles fit effortlessly inside a narrow **45% split pane** without awkward wrapping — **CRITICAL:** ships weight `400` ONLY; set `font-weight: 400; font-synthesis: none;` to stop fake bolding! If you need medium/semibold serif subheadings or non-Western-European glyphs, choose **Newsreader** instead ([FontAlternatives measured](https://fontalternatives.com/blog/inter-font-pairings), [Instrument Serif GitHub](https://github.com/Instrument/instrument-serif), [Newsreader](https://fonts.google.com/specimen/Newsreader)). *Note:* Vercel's **Geist Serif** is **not** on Google Fonts yet (npm/releases only) ([Geist GitHub](https://github.com/vercel/geist-font)). |
| **UI & Body Sans** | **`Geist`** (Google Fonts / `next/font/google`) or **`Inter`** (`400`, `500`, `600`) | Crisp Swiss-inspired screen legibility at 14–16px; **Inter** has `0.546 em` x-height and pairs effortlessly with Newsreader/Instrument Serif ([Vercel Geist](https://vercel.com/font), [FontAlternatives](https://fontalternatives.com/blog/inter-font-pairings)). Do **not** use the display serif on buttons, inputs, or micro-labels. |
| **Code, Terminal & Numeric Metrics** | **`JetBrains Mono`** (`400`, `500`) | **`0.550 em` x-height** — within **1%** of Inter (`0.546 em`), so inline `` `tool_use` `` tokens sit level inside prose! Supports Cyrillic, Greek, ligatures, and crisp box-drawing (`├─`, `└─`). *(Caveat: Google Fonts' **Geist Mono** at `0.530 em` ships **without** `liga`/`calt` features)* ([FontAlternatives](https://fontalternatives.com/blog/inter-font-pairings), [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono)). Always enable `font-variant-numeric: tabular-nums` on timers, token bars, and cost counters. |

**Type Scale (16px root):**
- Display H1 (**Lesson** title): `Instrument Serif`, `2.5rem` (40px) desktop / `2rem` (32px) pane-compact, `line-height: 1.08`, `letter-spacing: -0.015em`, `font-weight: 400`, `font-synthesis: none`.
- Section H2 (**Widget** title / **Test** stem): `Instrument Serif`, `1.625rem` (26px), `line-height: 1.15`, `400`.
- Eyebrow / Breadcrumb / Keycap: `JetBrains Mono`, `0.75rem` (12px), `letter-spacing: 0.06em`, `uppercase`, `--ink-muted` (keycaps `--ink-secondary` on `--bg-elevated`).
- Body prose (**Lesson** / **Tutor**): `Geist` / `Inter`, `0.9375rem` (15px) — `1rem` (16px), `line-height: 1.62`, max line measure `62ch` inside right pane (`#c5cad6`).
- Code / Terminal / JSON: `JetBrains Mono`, `0.8125rem` (13px), `line-height: 1.55`.

### 7.4 Spacing, Radii, Elevation, Terminal Chrome & Motion

- **Spacing grid:** 4px base (`4, 8, 12, 16, 20, 24, 32, 48`). Pane inner padding: `20px` compact / `28px` desktop. Card gap: `12–16px`.
- **Radii:** `--radius-sm: 4px` (keycaps, status pills, inline code), `--radius-md: 8px` (buttons, inputs, graph nodes), `--radius-lg: 12px` (cards, terminal windows, **Widget** frame). Zero bubbly pill-everything slop!
- **Elevation (border-first, minimal shadow):** Prefer 1px `--border-subtle` + tonal step (`#0d0f14` → `#13161e` → `#181c26`) over heavy drop shadows. Reserve a single subtle shadow (`0 12px 32px -12px rgb(0 0 0 / 0.55)`) for floating command palettes/popovers only.
- **Terminal Window Chrome:** Top bar `36px` height, `--bg-surface`, bottom `1px solid --border-subtle`; left-aligned 3 muted 10px dots (`#e5887e/55`, `#e8b96a/55`, `#72cca0/55` — bright enough to read as macOS chrome, quiet enough not to compete with content!), center monospace file path (`claude.settings.json`), right-aligned action icon buttons (`Copy`, `Reset`, `Diff`). Tree connectors (`├─`, `└─`, `│`) rendered in `JetBrains Mono` `--ink-muted` with `aria-hidden="true"` and semantic nested `<ul>`/`<li>` for screen readers.
- **Keycap hints:** `<kbd>` with `1px solid --border-default`, bottom border `2px`, `--bg-elevated`, `JetBrains Mono 11px`, subtle `⌘K` affordance in top nav (height `52px` single-row minimal bar: Brand badge + breadcrumb + progress dot strip + `⌘K` + **Learner** avatar).
- **Motion tokens (via `motion/react`):**
  - Micro-interactions (hover, active pill, tab underline): `duration: 0.16`, ease `[0.22, 1, 0.36, 1]` (crisp deceleration, zero overshoot).
  - Stepper / layout transitions (`m.div layoutId`): spring `{ stiffness: 380, damping: 34, mass: 0.8 }` (critically damped — authoritative, not bouncy!).
  - Data meters (context bar, cost bar): `duration: 0.28`, ease `[0.22, 1, 0.36, 1]`.
  - Wrapped in `<MotionConfig reducedMotion="user">` so OS reduced-motion automatically suppresses transforms/layout motion in favor of subtle opacity fades ([Motion a11y](https://motion.dev/docs/react-accessibility)).

### 7.5 WCAG 2.2 & Responsive Split-Pane Rules

- **WCAG 2.2 2.5.8 (Target Size Minimum):** Every clickable node control, step button, dot toggle, and keycap button meets **≥24×24 CSS px** (prefer **32–36px** touch-friendly targets on buttons). Give the `react-resizable-panels` `Separator` a **1px visible line** centered inside a **≥12–20px invisible hit target** via `resizeTargetMinimumSize` (desktop pointer fine target ~20px, touch ~28px per Apple HIG note in [`react-resizable-panels`](https://github.com/bvaughn/react-resizable-panels)) (WCAG 2.2 SC 2.5.8).
- **WCAG 2.2 2.4.11 (Focus Not Obscured):** Set `scroll-margin-top: 68px` on every scrollable anchor/heading inside the right **Lesson** pane so sticky `52px` top nav never covers focused elements (WCAG 2.2 SC 2.4.11).
- **WCAG 2.2 2.3.3 (Animation from Interactions):** Driven by `<MotionConfig reducedMotion="user">` + `@media (prefers-reduced-motion: reduce)` CSS fallback (WCAG 2.1/2.2 SC 2.3.3).
- **Responsive breakpoints (never destroy Widget state!):**
  - **`≥1024px` (Desktop):** Side-by-side `react-resizable-panels` (`minSize="35%"`, `maxSize="70%"`, default `55%` **Widget** / `45%` **Lesson+Tutor**). **Lesson** and **Tutor** share the right pane via a clean segmented top header `[ Lesson | Tutor ]` *or* pinned collapsible **Tutor** drawer docked at bottom of right pane (recommended default to debate in **#11**!).
  - **`768–1023px` (Tablet):** Default `50/50` or collapsible full-height drawer for **Tutor** so CodeMirror / `@xyflow/react` stay usable without cramped columns.
  - **`<768px` (Mobile):** Single-pane segmented bar `[ Widget | Lesson | Tutor ]`. Keep the **Widget** mounted (CSS `hidden` / off-screen `aria-hidden` or store state in Zustand keyed by `lessonId`) so switching to read **Tutor** never wipes edits or step position!

---

## 8. Implementation Risks, Pitfalls & Open Decisions for Ticket #11

### High-Impact Pitfalls Checklist
1. **Prompt-cache busting:** Putting live `WidgetStateSnapshot` in the system prompt invalidates LithosAI prefix caching on every slider tweak. *Fix:* Append snapshot strictly in the user turn / tool response.
2. **Split-attention overload:** Plain prose referring to *"the yellow box on the left"* causes extraneous cognitive load. *Fix:* Interactive cross-link pills calling `highlightNode` / `focusLineRange`.
3. **Unnecessary library bloat:** Accidentally bundling Monaco (+704 kB gz), `codemirror-json-schema` (+280 kB YAML), `shiki/bundle/full` (+1.2 MB gz), `elkjs` (+150–390 kB gz), or Recharts (+161–173 kB gz) into the global chunk. *Fix:* Dynamic import per **Widget** engine + enforce CI bundle-size budgets.
4. **`react-resizable-panels` v4 / `motion` v15 / `@xyflow/react` v13 API gotchas:** Direct DOM child rule in `Group`, `inert` exit elements breaking tests, `width`/`height` vs `measured` in React Flow, `ResponsiveContainer` SSR blank frames in Recharts.
5. **Unverified client-side grading:** Putting Test answer keys in MDX client props leaks CCAR-F answers in DevTools. *Fix:* Strip answer keys before client serialization; re-run pure `WidgetEngine.evaluateGoal()` server-side.
6. **Patronizing senior engineers:** Over-explaining basic CLI concepts on screen causes *expertise reversal* churn. *Fix:* Keep primary prose crisp/architectural; tuck analogies cleanly behind *"I don't understand"*.
7. **Font fake-bolding:** Omitting `font-synthesis: none` on `Instrument Serif` (weight 400 only) produces ugly faux-bold headlines in Chromium/Safari.

### Decision Prompts Ready for Ticket #11
1. **Right-pane layout (`Lesson` + `Tutor`):** Docked collapsible **Tutor** composer at bottom of right pane alongside scrollable **Lesson** (recommended — keeps reading & coaching together without tab-switching), vs `[ Lesson | Tutor ]` tabs?
2. **Display serif:** `Instrument Serif` (editorial, ultra-condensed for 45% pane, single weight 400) vs `Newsreader` (variable weight/opsz, slightly calmer textbook voice)?
3. **Widget rollout scope for v1:** Ship all **12 parameterized engines** in Wave 1 (recommended if prioritizing full CCAR-F breadth), or start with top **6 core engines** covering D1+D2+D3 (65% exam weight) and expand?
4. **Interactive Test share:** What ratio of **Test** items should be **Widget-embedded** (`configure-to-pass` / `diagnose-and-highlight`) vs pure CCAR-F-faithful scenario MCQs/multi-response (e.g., 1–2 Widget challenges + 3 MCQs per **Test**, keeping **Mock Exam** 100% pure MCQ/multi-response to match real exam conditions)?
5. **"I don't understand" behavior:** Client-side instant swap to pre-authored analogy + simplified **Widget** view (recommended — 0 ms latency, $0 token cost!) with an optional *"Still fuzzy — ask Tutor"* escalation, vs immediately calling Kimi K3.1 Pro?

---

## 9. Primary-Source References

- `shipped-it.dev` ("Diversified"): [Homepage](https://shipped-it.dev) · [How It Works](https://shipped-it.dev/how-it-works) · [Curriculum](https://shipped-it.dev/curriculum)
- Interactive explainer craft: [Bret Victor — Explorable Explanations](https://worrydream.com/ExplorableExplanations/) · [Bret Victor — Up and Down the Ladder of Abstraction](https://worrydream.com/LadderOfAbstraction/) · [Bret Victor — Learnable Programming](https://worrydream.com/LearnableProgramming/) · [Sam Rose — Load Balancing & Memory Allocation architecture](https://www.patreon.com/samwho/posts/hello-world-83948030) · [Sam Rose — Buttondown interview](https://buttondown.com/blog/sam-rose) · [Sam Rose — Write That Blog](https://writethatblog.substack.com/p/sam-rose-on-technical-blogging) · [Sam Rose — Overcommitted Ep. 46](https://overcommitted.dev/interactive-computer-science-education-sam-rose-on-visual-learning-developer-teaching) · [Josh Comeau — How I Built My Blog](https://www.joshwcomeau.com/blog/how-i-built-my-blog) · [Josh Comeau — Sandpack Playgrounds](https://www.joshwcomeau.com/react/next-level-playground) · [Brilliant.org — How Brilliant Teaches Math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/) · [Scrimba — Scrims & Explain](https://docs.scrimba.com/explain/scrims) · [Scrimba — Origin](https://scrimba.com/articles/how-scrimba-came-to-be) · [Learn UI — Explorable Explanations (Ciechanowski)](https://learn-ui.com/chapters/explaining/explorable-explanations)
- Cognitive science & learning outcomes: Freeman et al. (2014), *PNAS* ("Active learning increases student performance in science, engineering, and mathematics", 225 studies, indexed via NIH/PubMed) · [Deslauriers et al. 2019 (*PNAS*)](https://www.pnas.org/doi/full/10.1073/pnas.1821936116) · [Kulik, Kulik & Bangert-Drowns 1990 (*Review of Educational Research*)](https://journals.sagepub.com/doi/10.3102/00346543060002265) · Reich (2014), *EDUCAUSE Review* (MOOC completion & student intent) · [Ayres & Sweller — Split-Attention Principle](https://www.cambridge.org/core/books/cambridge-handbook-of-multimedia-learning/splitattention-principle-in-multimedia-learning/194CBCD1A3C911116CCB5F403AC7E415) · [Cognitive Load Theory in Computing Education (*ACM TOCE* 2022)](https://dl.acm.org/doi/10.1145/3483843) · [Extraneous Cognitive Load in Digital Learning (*Educational Psychology Review* 2021)](https://link.springer.com/article/10.1007/s10648-021-09624-7)
- React 19 widget stack (verified Dec 2026): [`react-resizable-panels` releases](https://github.com/bvaughn/react-resizable-panels/releases) · [`react-resizable-panels` 4.27.5 spec](https://javascriptlibraries.com/package/react-resizable-panels) · [`@xyflow/react` npm](https://www.npmjs.com/package/@xyflow/react) · [React Flow SSR](https://reactflow.dev/learn/advanced-use/ssr-ssg-configuration) · [React Flow Accessibility](https://reactflow.dev/learn/advanced-use/accessibility) · [React Flow Layouting](https://reactflow.dev/learn/layouting/layouting) · [React Flow v12 Migration](https://reactflow.dev/learn/troubleshooting/migrate-to-v12) · [`@xyflow/react` Bundlephobia](https://bundlephobia.com/package/@xyflow/react) · [`motion` Bundle Size](https://motion.dev/docs/react-reduce-bundle-size) · [`motion` Accessibility](https://motion.dev/docs/react-accessibility) · [`motion` v15.0.3 analysis](https://www.issoh.co.jp/tech/details/3016/) · [`shiki` releases](https://github.com/shikijs/shiki/releases) · [`shiki` Bundles](https://shiki.style/guide/bundles) · [`shiki` Transformers](https://shiki.style/packages/transformers) · [`shiki` Next.js RSC](https://shiki.style/packages/next) · [`shiki` Theme Colors](https://shiki.style/guide/theme-colors) · [CodeMirror vs Monaco (Dec 2026)](https://zairalabs.ai/guide/compare/codemirror-vs-monaco-editor) · [CodeMirror 6 vs Monaco benchmark (Oct 2026)](https://git.stroblme.de/Fluksio/app/commit/87e750c776bd18a4fe734f963d497be79037d5a9) · [`codemirror-json-schema` #149](https://github.com/jsonnext/codemirror-json-schema/issues/149) · [React 19 Diff Viewers (Dec 2026)](https://detentui.com/guides/react-diff-viewer) · [`recharts` v3.11.3 releases](https://github.com/recharts/recharts/releases/tag/v3.11.3) · [`recharts` measured review](https://mrkeyoor.com/libs/recharts/) · [`zustand` npm](https://www.npmjs.com/package/zustand) · [`zod` releases](https://github.com/colinhacks/zod/releases) · [`zod` release feed](https://latest.md/zod)
- Agent-to-UI sync protocols: [Vercel AI SDK Client Tool Calling](https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-with-tool-calling) · [AI SDK Troubleshooting](https://ai-sdk.dev/docs/troubleshooting/tool-invocation-missing-result) · [AI SDK Tool Approvals](https://ai-sdk.dev/docs/agents/tool-approvals) · [CopilotKit Frontend Tools](https://docs.copilotkit.ai/ag2/frontend-tools) · [CopilotKit Shared State](https://docs.copilotkit.ai/shared-state) · [AG-UI Protocol Tools](https://docs.ag-ui.com/concepts/tools) · [TanStack AI Client Tools](https://tanstack.com/ai/latest/docs/tools/client-tools)
- Typography, dark-mode contrast & accessibility: [Instrument Serif](https://github.com/Instrument/instrument-serif) · [Newsreader](https://fonts.google.com/specimen/Newsreader) · [Fraunces](https://fonts.google.com/specimen/Fraunces) · [Vercel Geist Font](https://vercel.com/font) · [Geist GitHub](https://github.com/vercel/geist-font) · [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) · [FontAlternatives measured pairings (Dec 2026)](https://fontalternatives.com/blog/inter-font-pairings) · [WAI-ARIA Window Splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter) · [WAI-ARIA 1.3](https://w3c.github.io/aria) · WCAG 2.2 SC 2.5.8 (Target Size Minimum), SC 2.4.11 (Focus Not Obscured), SC 2.3.3 (Animation from Interactions), SC 1.4.11 (Non-text Contrast) · APCA W3 0.0.98G-4g perceptual contrast model (`apcacontrast.com`) · Pi coding agent theme docs (`pi.dev`)
- CCAR-F exam reference: Sibling dossier [Issue #2](https://github.com/SiddharthMuramkar/intercept/issues/2) (official CCAR-F v1.2 Exam Guide blueprint & 6 scenarios)
