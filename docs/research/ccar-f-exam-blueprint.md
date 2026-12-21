# Research Dossier: Official CCAR-F v1.2 Exam Blueprint, Task Statements & 6 Exam Scenarios

> **Status:** Primary-source research dossier for Intercept (`#2`), unblocking `#10` (Curriculum Structure, Topic Count & Exam Simulation Scope) and `#11` (Split-Pane Lesson UX, Widget Catalogue & Lessons Learned).
> **Verified as of:** December 21, 2026.
> **Authoritative Primary Sources:**
> - **CCAR-F Exam Guide v1.2 (Effective December 2026):** [PDF (`cc.sj-cdn.net`)](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)
> - **CCAR-F Exam Guide v1.1 (Effective November 2026, superseded — fetched for diff):** [PDF (`cc.sj-cdn.net`)](https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946250/Claude_Certified_Architect_-_Foundations_Exam_Guide.pdf)
> - **Anthropic Partner Academy — CCAR-F Certification Page:** [Skilljar Course Page](https://anthropic-partners.skilljar.com/claude-certified-architect-foundations-certification)
> - **Anthropic Partner Academy — Certification FAQ:** [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications)
> - **Pearson VUE Anthropic Program Page (cited in Exam Guide v1.2 & FAQ):** [Pearson VUE](https://www.pearsonvue.com/us/en/anthropic.html)

---

## Executive Summary

1. **Official v1.2 is live and differs materially from most third-party guides.** Anthropic published Version 1.2 of the *Claude Certified Architect – Foundations* (`CCAR-F`) Exam Guide marked *Effective December 2026* (observed uploaded December 10, 2026 per [Velza](https://www.velza.com/blog/ccar-f-exam-guide-version-1-2) and [Thomas De Vos](https://thomasdevos.com/how-to-prepare-for-claude-certified-architect-exam)). It keeps the **60-item, 120-minute, 720 scaled passing score, $125 USD, 12-month validity, 5 Exam Domains (27/18/20/20/15%), 30 Task Statements, 6 Exam Scenarios, 4 Preparation Exercises, and 12 Sample Questions** unchanged from v1.1, while making **two substantive changes**: (a) item format narrows from *"Multiple-choice and multiple-response"* to *"Scenario-based multiple-choice items"*, and (b) new Knowledge & Skills bullets land in **Task Statements 3.1, 3.6, and 5.1** ([v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications)).
2. **CCAR-F does *not* have 70 questions or 10 unscored items.** The other four Claude certifications (`CCAO-F`, `CCDV-F`, `CCDV-P`, `CCAR-P`) have **70 questions (60 scored, 10 unscored)**. `CCAR-F` explicitly remains **60 questions** with zero mention of unscored items in either v1.2 or the FAQ ([Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications); [v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
3. **Anthropic's own Skilljar course page currently embeds a stale PDF link.** As of December 21, 2026, the [CCAR-F Skilljar Certification Page](https://anthropic-partners.skilljar.com/claude-certified-architect-foundations-certification) still links to the July 2026 v1.0 PDF (`1783542750`), even though the authoritative v1.2 PDF (`1796944047`) is live on the Partner Certifications hub ([Thomas De Vos](https://thomasdevos.com/claude-certification-exam-changes-7-december-2026); [Velza](https://www.velza.com/ccar-f)). Intercept should treat the **v1.2 PDF** as canonical.
4. **Anthropic retired its practice exam.** The only official items remaining are the **12 Sample Questions** in Section 9 of the Exam Guide — and they cover only **4 of the 6 Exam Scenarios** (Scenarios 1, 2, 3, and 5; Scenarios 4 and 6 have **0** official sample questions), with answer keys heavily skewed (`10 × A`, `2 × B`, `0 × C`, `0 × D`) ([v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications)).
5. **Recommended Intercept Curriculum:** **6 Topics** (5 Exam Domain Topics + 1 Cross-Cutting Exam Scenario Synthesis Topic) containing **36 Lesson → Test pairs** (all 30 Task Statements 1:1 + 6 Exam Scenario integration pairs), plus a **Mock Exam** simulator sampling 4 of 6 Exam Scenarios (60 single-select scenario-based MCQs, 120 minutes, balanced A/B/C/D answer keys, domain-weighted diagnostic reporting).

---

## 1. Exam Logistics, Policies & Scoring Rules

All entries below are verified directly against the [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) and the [Anthropic Partner Academy Certification FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications).

| Attribute | Official Requirement / Value | Primary Source |
| :--- | :--- | :--- |
| **Credential Name** | Claude Certified Architect – Foundations | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| **Exam Code** | `CCAR-F` | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| **Target Audience** | Solution architect with ~6+ months hands-on experience with Claude APIs, Agent SDK, Claude Code, and MCP | [v1.2 PDF §2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| **Formal Prerequisites** | None (no course required; Foundations is not required before Professional) | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Number of Items** | **60 items** (no unscored items listed; contrast with `CCAO-F`, `CCDV-F`, `CCDV-P`, `CCAR-P` which are 70 total: 60 scored, 10 unscored) | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Item Format** | **Scenario-based multiple-choice items** (*only*; multiple-response removed in v1.2 and FAQ states *"multiple choice questions only"*) | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Exam Structure** | **4 Exam Scenarios drawn at random from a published bank of 6** | [v1.2 PDF §3, §5](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| **Time Limit** | **120 minutes** (~2 min/item); plan **~135 minutes total seat time** including check-in, instructions, and brief post-exam survey | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Languages** | English and Japanese only (browser translation tools prohibited) | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Delivery & Format** | Proctored, closed-book via **Pearson VUE**: online proctored (**OnVUE**) and/or test center (notes, docs, translation tools, AI assistants prohibited) | [v1.2 PDF §3, §11, §13](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Passing Score** | **Scaled score of 720** on a scale of **100–1,000** (criterion-referenced standard setting; equates difficulty across forms — *not* 72% raw) | [v1.2 PDF §3, §10](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Result Reporting** | On-screen score immediately at end (+ printed report at test center); pass/fail, scaled score (100–1,000), and **percent-correct by Exam Domain** (diagnostic only — pass/fail depends solely on total scaled score). Credly badge issued after routine security review. | [v1.2 PDF §3, §10](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Exam Fee (List)** | **$125 USD** per attempt (increased from $99 effective **June 30, 2026**). Partner-tier discounts apply automatically at Pearson checkout: Registered/Certified = full price; Select/Preferred/Global Premier = 50% off; **Global Premier = 100% off through Dec 31, 2026** (then 50% off). | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Eligibility** | **Claude Partner Network organizations only** (company email on recognized domain; personal emails rejected); minimum age **18**; supported countries only; counts toward Claude Partner Network eligibility. Note: Pearson cannot process payments in 13 countries (AF, BD, BJ, CM, GM, GH, LB, NG, PK, SN, TZ, TG, UG) or sanctioned regions (CU, IR, KP, restricted UA). Iran exam delivery suspended effective Sept 8, 2026 (OFAC GL-G suspension). OnVUE ID excluded for BY, CU, KP, RU, SY, restricted UA. | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Registration & SSO** | Starting **Nov 12, 2026 (8 a.m. PT)**: SSO from Anthropic Partner Academy directly to Pearson VUE; pay and schedule simultaneously at Pearson checkout. Unbooked registrations made before Nov 12, 2026 remain valid for **5 years**. Direct Pearson login retired. | [v1.2 PDF §11](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Cancel / Reschedule** | **OnVUE:** up to **1 hour** prior. **Test center:** up to **48 hours** prior. Later changes or no-shows forfeit fee. Rescheduling keeps locked price/discount. Cancelling triggers automatic Pearson refund (7–10 business days) and releases locked price. Switching English ↔ Japanese or OnVUE ↔ test center requires cancel + rebook from Partner Academy. | [v1.2 PDF §11, §12](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **ID & Name Rules** | Valid, unexpired government-issued photo ID matching registration exactly (Latin letters). **1 self-service name update per year** (locks on confirm even if only editing phone/address). OnVUE syncs near real-time; test centers sync once/day (**update ≥24 hours ahead**). Support requests (`certifications-support@anthropic.com`) require 24–48 business hours. | [v1.2 PDF §12](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Accommodations & ESL** | Must be requested & approved **before scheduling** (plan **10+ days** ahead via [Pearson Accommodations](https://www.pearsonvue.com/us/en/test-takers/accommodations/pearson_approve.anthropic.html)). ESL extra time: email [ESL Form](https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794505880/Blank_ESL_Request_Form.pdf) + letterhead letter to `PVESLRequest@pearson.com` (3–5 business days; must cancel existing appointment first). | [v1.2 PDF §12](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Retake Policy** | Waiting periods: **14 days** after 1st fail, **30 days** after 2nd fail, **90 days** after 3rd fail. Max **4 attempts per rolling 12 months** *per exam*. Full exam fee (minus partner discount) applies to each attempt. Prior ProctorFree failed attempts before June 30, 2026 were cleared. | [v1.2 PDF §12](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Validity & Renewal** | **12 months** from award date (pre-June 30, 2026 6-month certs auto-extended to 12 months). **On-time renewal:** review changes + **free, non-proctored assessment** on Anthropic Partner Academy. **Lapsed:** retake full exam at full fee. Major content changes may require full retake. Badge managed via **Credly**. | [v1.2 PDF §3, §15](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Prohibited Items & NDA** | Stay on webcam/in view (OnVUE); clear workspace; no notes/books/phones/secondary monitors/smart watches/**smart glasses**/headphones/recording devices. Mandatory NDA prior to start (declining ends session with **no refund**). | [v1.2 PDF §13, §14](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| **Appeals & Support** | Appeal within **14 days** of decision/exam date via Pearson VUE (standard-setting outcome and individual items **not** appealable). Support: `certifications-support@anthropic.com` (SSO, profile, discounts, pre-Nov 12 refunds), `partner-support@anthropic.com` (domain rollup, 7–10 days), `anthropicstoresupport@pearson.com` (bulk vouchers / Skilling Asset Manager). | [v1.2 PDF §16](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Official Practice Exam** | **Retired** in the June 30, 2026 move to Pearson VUE. Only the 12 Sample Questions in Exam Guide §9 remain official. | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |

### Full Claude Certification Program Context (Dec 2026)

Per [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) and cross-exam December 2026 comparisons ([Velza](https://www.velza.com/blog/claude-exam-guide-changes-december-2026), [AI Cert Guides](https://aicertguides.com/blog/claude-exam-changes-december-2026)):

| Certification | List Fee | Items | Counts for Partner Network? | Dec 2026 Status |
| :--- | :--- | :--- | :--- | :--- |
| Claude Certified Associate – Foundations (`CCAO-F`) | $99 | 70 (60 scored, 10 unscored) | No | Objectives rewritten eff. Dec 7, 2026 (60 → 70 items) |
| Claude Certified Developer – Foundations (`CCDV-F`) | $125 | 70 (60 scored, 10 unscored) | Yes | Objectives rewritten eff. Dec 7, 2026 (53 → 70 items) |
| Claude Certified Developer – Professional (`CCDV-P`) | $175 | 70 (60 scored, 10 unscored) | Yes | New exam, v1.0 (Nov 2026) |
| **Claude Certified Architect – Foundations (`CCAR-F`)** | **$125** | **60 (no unscored listed)** | **Yes** | **NOT in Dec 7 rewrite; separate v1.2 eff. Dec 2026** |
| Claude Certified Architect – Professional (`CCAR-P`) | $175 | 70 (60 scored, 10 unscored) | Yes | Objectives rewritten eff. Dec 7, 2026 (63 → 70 items); treats CCAR-F as assumed base knowledge |

---

## 2. Version History & Verified Primary-Source Diff (v1.0 → v1.1 → v1.2)

From Section 18 (*Document Control*) of the [v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf):

| Version | Effective Date (Printed) | Upload Date (Observed) | Official Summary of Change |
| :--- | :--- | :--- | :--- |
| **1.0** | July 2026 | Jul 8, 2026 ([Velza](https://www.velza.com/ccar-f)) | Formatting and layout updates (first published Pearson-era guide; 60 MC/multiple-response items, 5 domains, 30 task statements) |
| **1.1** | November 2026 | Nov 17, 2026 ([Velza](https://www.velza.com/ccar-f)) | Registration, identification, and support updates (Pearson SSO/checkout, cancel/reschedule windows, refund rules, smart glasses added to prohibited items per [AI Cert Guides](https://aicertguides.com/blog/claude-exam-changes-december-2026); zero content changes) |
| **1.2** | **December 2026** (no specific day printed) | Dec 10, 2026 ([Velza](https://www.velza.com/ccar-f); [Thomas De Vos](https://thomasdevos.com/how-to-prepare-for-claude-certified-architect-exam)) | **Updated Knowledge and Skills, In-scope Topics, and item format** |

### Exact Word-Level Diff Verified Between Official v1.1 PDF and v1.2 PDF

Running a direct diff between our fetched copies of [v1.1 PDF](https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946250/Claude_Certified_Architect_-_Foundations_Exam_Guide.pdf) and [v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) confirms **every single semantic change**:

1. **Cover:** `Version 1.1 · Effective November 2026` → `Version 1.2 · Effective December 2026`.
2. **§3 Item Format:** `Multiple-choice and multiple-response items; each item states how many responses to select` → `Scenario-based multiple-choice items`.
3. **Task Statement 3.1** (added 1 Knowledge bullet + 1 Skills bullet):
   - *Knowledge:* `Permission rules in Claude Code settings files and Claude Code hooks as enforced configuration`
   - *Skills:* `Choosing among CLAUDE.md instructions, settings permission rules, and hooks based on whether a requirement is a preference, a prohibition, or an action that must run every time`
4. **Task Statement 3.6** (added 3 Knowledge bullets + 2 Skills bullets):
   - *Knowledge:* `--max-turns and --max-budget-usd CLI flags for capping the number of agentic turns and the spend of a non-interactive run`
   - *Knowledge:* `--system-prompt and --append-system-prompt CLI flags: replacing or extending the default system prompt`
   - *Knowledge:* `REVIEW.md as repository instructions for code review only`
   - *Skills:* `Setting turn and budget limits on automated pipeline runs so that Claude Code itself stops a run that would otherwise iterate or spend without bound`
   - *Skills:* `Using repository review instructions to tune what automated code review flags and skips`
5. **Task Statement 5.1** (added 1 Knowledge bullet):
   - *Knowledge:* `Sliding windows over conversation history and retrieved results, and the context that tool definitions consume`
6. **§17 Appendix — In-Scope Topics:**
   - *Added bullet:* `Claude Code enforcement and CI/CD controls: settings permissions, hooks, turn and spend limits, system prompt flags, REVIEW.md`
   - *Extended bullet:* `Context window optimization: trimming verbose tool outputs, structured fact extraction, position-aware input ordering` → `..., sliding windows, tool definition size`
7. **§18 Document Control:** Added row `1.2 | Updated Knowledge and Skills, In-scope Topics, and item format | December 2026`.

**Verified Unchanged (v1.1 → v1.2):** 60 items, 4 scenarios from bank of 6, 120 minutes, scaled 720 (100–1,000), $125 USD, 12-month validity, all 5 Exam Domain weights (27/18/20/20/15), all 30 Task Statement IDs & titles, all 6 Exam Scenarios, all 4 Preparation Exercises, all 12 Sample Questions (text, options, and answer keys `['A','B','A','A','A','A','B','A','A','A','A','A']`), Out-of-Scope list, and registration/retake/recertification/appeals policies.

---

## 3. Exam Content Outline (Blueprint): 5 Exam Domains

Per §4 of the [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf). Approximate item counts are derived from `weight × 60` (not printed in the PDF — guide states *"approximate proportion of scored items"*).

| # | Exam Domain | Weight | Approx. Items (of 60) | Task Statements | Task Statement Count |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **1** | **Agentic Architecture & Orchestration** | **27%** | ~16 | 1.1 – 1.7 | 7 |
| **2** | **Tool Design & MCP Integration** | **18%** | ~11 | 2.1 – 2.5 | 5 |
| **3** | **Claude Code Configuration & Workflows** | **20%** | ~12 | 3.1 – 3.6 | 6 |
| **4** | **Prompt Engineering & Structured Output** | **20%** | ~12 | 4.1 – 4.6 | 6 |
| **5** | **Context Management & Reliability** | **15%** | ~9 | 5.1 – 5.6 | 6 |
| | **Total** | **100%** | **60** | **30 Task Statements** | **30** |

---

## 4. Complete Task Statements (All 30 — Verbatim Fidelity from v1.2 PDF)

All content below is extracted verbatim (punctuation normalized from PDF glyph encoding) from §6 of the [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf). Bullets added in **v1.2** are flagged **`[NEW in v1.2]`**.

### Domain 1: Agentic Architecture & Orchestration (27% · 7 Task Statements)

#### Task Statement 1.1: Design and implement agentic loops for autonomous task execution
- **Knowledge of:**
  - The agentic loop lifecycle: sending requests to Claude, inspecting `stop_reason` (`"tool_use"` vs `"end_turn"`), executing requested tools, and returning results for the next iteration
  - How tool results are appended to conversation history so the model can reason about the next action
  - The distinction between model-driven decision-making (Claude reasons about which tool to call next based on context) and pre-configured decision trees or tool sequences
- **Skills in:**
  - Implementing agentic loop control flow that continues when `stop_reason` is `"tool_use"` and terminates when `stop_reason` is `"end_turn"`
  - Adding tool results to conversation context between iterations so the model can incorporate new information into its reasoning
  - Avoiding anti-patterns such as parsing natural language signals to determine loop termination, setting arbitrary iteration caps as the primary stopping mechanism, or checking for assistant text content as a completion indicator

#### Task Statement 1.2: Orchestrate multi-agent systems with coordinator-subagent patterns
- **Knowledge of:**
  - Hub-and-spoke architecture where a coordinator agent manages all inter-subagent communication, error handling, and information routing
  - How subagents operate with isolated context — they do not inherit the coordinator's conversation history automatically
  - The role of the coordinator in task decomposition, delegation, result aggregation, and deciding which subagents to invoke based on query complexity
  - Risks of overly narrow task decomposition by the coordinator, leading to incomplete coverage of broad research topics
- **Skills in:**
  - Designing coordinator agents that analyze query requirements and dynamically select which subagents to invoke rather than always routing through the full pipeline
  - Partitioning research scope across subagents to minimize duplication (e.g., assigning distinct subtopics or source types to each agent)
  - Implementing iterative refinement loops where the coordinator evaluates synthesis output for gaps, re-delegates to search and analysis subagents with targeted queries, and re-invokes synthesis until coverage is sufficient
  - Routing all subagent communication through the coordinator for observability, consistent error handling, and controlled information flow

#### Task Statement 1.3: Configure subagent invocation, context passing, and spawning
- **Knowledge of:**
  - The `Task` tool as the mechanism for spawning subagents, and the requirement that `allowedTools` must include `"Task"` for a coordinator to invoke subagents
  - That subagent context must be explicitly provided in the prompt — subagents do not automatically inherit parent context or share memory between invocations
  - The `AgentDefinition` configuration including descriptions, system prompts, and tool restrictions for each subagent type
  - Fork-based session management for exploring divergent approaches from a shared analysis baseline
- **Skills in:**
  - Including complete findings from prior agents directly in the subagent's prompt (e.g., passing web search results and document analysis outputs to the synthesis subagent)
  - Using structured data formats to separate content from metadata (source URLs, document names, page numbers) when passing context between agents to preserve attribution
  - Spawning parallel subagents by emitting multiple `Task` tool calls in a single coordinator response rather than across separate turns
  - Designing coordinator prompts that specify research goals and quality criteria rather than step-by-step procedural instructions, to enable subagent adaptability

#### Task Statement 1.4: Implement multi-step workflows with enforcement and handoff patterns
- **Knowledge of:**
  - The difference between programmatic enforcement (hooks, prerequisite gates) and prompt-based guidance for workflow ordering
  - When deterministic compliance is required (e.g., identity verification before financial operations), prompt instructions alone have a non-zero failure rate
  - Structured handoff protocols for mid-process escalation that include customer details, root cause analysis, and recommended actions
- **Skills in:**
  - Implementing programmatic prerequisites that block downstream tool calls until prerequisite steps have completed (e.g., blocking `process_refund` until `get_customer` has returned a verified customer ID)
  - Decomposing multi-concern customer requests into distinct items, then investigating each in parallel using shared context before synthesizing a unified resolution
  - Compiling structured handoff summaries (customer ID, root cause, refund amount, recommended action) when escalating to human agents who lack access to the conversation transcript

#### Task Statement 1.5: Apply Agent SDK hooks for tool call interception and data normalization
- **Knowledge of:**
  - Hook patterns (e.g., `PostToolUse`) that intercept tool results for transformation before the model processes them
  - Hook patterns that intercept outgoing tool calls to enforce compliance rules (e.g., blocking refunds above a threshold)
  - The distinction between using hooks for deterministic guarantees versus relying on prompt instructions for probabilistic compliance
- **Skills in:**
  - Implementing `PostToolUse` hooks to normalize heterogeneous data formats (Unix timestamps, ISO 8601, numeric status codes) from different MCP tools before the agent processes them
  - Implementing tool call interception hooks that block policy-violating actions (e.g., refunds exceeding $500) and redirect to alternative workflows (e.g., human escalation)
  - Choosing hooks over prompt-based enforcement when business rules require guaranteed compliance

#### Task Statement 1.6: Design task decomposition strategies for complex workflows
- **Knowledge of:**
  - When to use fixed sequential pipelines (prompt chaining) versus dynamic adaptive decomposition based on intermediate findings
  - Prompt chaining patterns that break reviews into sequential steps (e.g., analyze each file individually, then run a cross-file integration pass)
  - The value of adaptive investigation plans that generate subtasks based on what is discovered at each step
- **Skills in:**
  - Selecting task decomposition patterns appropriate to the workflow: prompt chaining for predictable multi-aspect reviews, dynamic decomposition for open-ended investigation tasks
  - Splitting large code reviews into per-file local analysis passes plus a separate cross-file integration pass to avoid attention dilution
  - Decomposing open-ended tasks (e.g., "add comprehensive tests to a legacy codebase") by first mapping structure, identifying high-impact areas, then creating a prioritized plan that adapts as dependencies are discovered

#### Task Statement 1.7: Manage session state, resumption, and forking
- **Knowledge of:**
  - Named session resumption using `--resume <session-name>` to continue a specific prior conversation
  - `fork_session` for creating independent branches from a shared analysis baseline to explore divergent approaches
  - The importance of informing the agent about changes to previously analyzed files when resuming sessions after code modifications
  - Why starting a new session with a structured summary is more reliable than resuming with stale tool results
- **Skills in:**
  - Using `--resume` with session names to continue named investigation sessions across work sessions
  - Using `fork_session` to create parallel exploration branches (e.g., comparing two testing strategies or refactoring approaches from a shared codebase analysis)
  - Choosing between session resumption (when prior context is mostly valid) and starting fresh with injected summaries (when prior tool results are stale)
  - Informing a resumed session about specific file changes for targeted re-analysis rather than requiring full re-exploration

---

### Domain 2: Tool Design & MCP Integration (18% · 5 Task Statements)

#### Task Statement 2.1: Design effective tool interfaces with clear descriptions and boundaries
- **Knowledge of:**
  - Tool descriptions as the primary mechanism LLMs use for tool selection; minimal descriptions lead to unreliable selection among similar tools
  - The importance of including input formats, example queries, edge cases, and boundary explanations in tool descriptions
  - How ambiguous or overlapping tool descriptions cause misrouting (e.g., `analyze_content` vs `analyze_document` with near-identical descriptions)
  - The impact of system prompt wording on tool selection: keyword-sensitive instructions can create unintended tool associations
- **Skills in:**
  - Writing tool descriptions that clearly differentiate each tool's purpose, expected inputs, outputs, and when to use it versus similar alternatives
  - Renaming tools and updating descriptions to eliminate functional overlap (e.g., renaming `analyze_content` to `extract_web_results` with a web-specific description)
  - Splitting generic tools into purpose-specific tools with defined input/output contracts (e.g., splitting a generic `analyze_document` into `extract_data_points`, `summarize_content`, and `verify_claim_against_source`)
  - Reviewing system prompts for keyword-sensitive instructions that might override well-written tool descriptions

#### Task Statement 2.2: Implement structured error responses for MCP tools
- **Knowledge of:**
  - The MCP `isError` flag pattern for communicating tool failures back to the agent
  - The distinction between transient errors (timeouts, service unavailability), validation errors (invalid input), business errors (policy violations), and permission errors
  - Why uniform error responses (generic "Operation failed") prevent the agent from making appropriate recovery decisions
  - The difference between retryable and non-retryable errors, and how returning structured metadata prevents wasted retry attempts
- **Skills in:**
  - Returning structured error metadata including `errorCategory` (transient/validation/permission), `isRetryable` boolean, and human-readable descriptions
  - Including `retriable: false` flags and customer-friendly explanations for business rule violations so the agent can communicate appropriately
  - Implementing local error recovery within subagents for transient failures, propagating to the coordinator only errors that cannot be resolved locally along with partial results and what was attempted
  - Distinguishing between access failures (needing retry decisions) and valid empty results (representing successful queries with no matches)

#### Task Statement 2.3: Distribute tools appropriately across agents and configure tool choice
- **Knowledge of:**
  - The principle that giving an agent access to too many tools (e.g., 18 instead of 4–5) degrades tool selection reliability by increasing decision complexity
  - Why agents with tools outside their specialization tend to misuse them (e.g., a synthesis agent attempting web searches)
  - Scoped tool access: giving agents only the tools needed for their role, with limited cross-role tools for specific high-frequency needs
  - `tool_choice` configuration options: `"auto"`, `"any"`, and forced tool selection (`{"type": "tool", "name": "..."}`)
- **Skills in:**
  - Restricting each subagent's tool set to those relevant to its role, preventing cross-specialization misuse
  - Replacing generic tools with constrained alternatives (e.g., replacing `fetch_url` with `load_document` that validates document URLs)
  - Providing scoped cross-role tools for high-frequency needs (e.g., a `verify_fact` tool for the synthesis agent) while routing complex cases through the coordinator
  - Using `tool_choice` forced selection to ensure a specific tool is called first (e.g., forcing `extract_metadata` before enrichment tools), then processing subsequent steps in follow-up turns
  - Setting `tool_choice: "any"` to guarantee the model calls a tool rather than returning conversational text

#### Task Statement 2.4: Integrate MCP servers into Claude Code and agent workflows
- **Knowledge of:**
  - MCP server scoping: project-level (`.mcp.json`) for shared team tooling vs user-level (`~/.claude.json`) for personal/experimental servers
  - Environment variable expansion in `.mcp.json` (e.g., `${GITHUB_TOKEN}`) for credential management without committing secrets
  - That tools from all configured MCP servers are discovered at connection time and available simultaneously to the agent
  - MCP resources as a mechanism for exposing content catalogs (e.g., issue summaries, documentation hierarchies, database schemas) to reduce exploratory tool calls
- **Skills in:**
  - Configuring shared MCP servers in project-scoped `.mcp.json` with environment variable expansion for authentication tokens
  - Configuring personal/experimental MCP servers in user-scoped `~/.claude.json`
  - Enhancing MCP tool descriptions to explain capabilities and outputs in detail, preventing the agent from preferring built-in tools (like `Grep`) over more capable MCP tools
  - Choosing existing community MCP servers over custom implementations for standard integrations (e.g., Jira), reserving custom servers for team-specific workflows
  - Exposing content catalogs as MCP resources to give agents visibility into available data without requiring exploratory tool calls

#### Task Statement 2.5: Select and apply built-in tools (Read, Write, Edit, Bash, Grep, Glob) effectively
- **Knowledge of:**
  - `Grep` for content search (searching file contents for patterns like function names, error messages, or import statements)
  - `Glob` for file path pattern matching (finding files by name or extension patterns)
  - `Read`/`Write` for full file operations; `Edit` for targeted modifications using unique text matching
  - When `Edit` fails due to non-unique text matches, using `Read` + `Write` as a fallback for reliable file modifications
- **Skills in:**
  - Selecting `Grep` for searching code content across a codebase (e.g., finding all callers of a function, locating error messages)
  - Selecting `Glob` for finding files matching naming patterns (e.g., `**/*.test.tsx`)
  - Using `Read` to load full file contents followed by `Write` when `Edit` cannot find unique anchor text
  - Building codebase understanding incrementally: starting with `Grep` to find entry points, then using `Read` to follow imports and trace flows, rather than reading all files upfront
  - Tracing function usage across wrapper modules by first identifying all exported names, then searching for each name across the codebase

---

### Domain 3: Claude Code Configuration & Workflows (20% · 6 Task Statements)

#### Task Statement 3.1: Configure CLAUDE.md files with appropriate hierarchy, scoping, and modular organization
- **Knowledge of:**
  - The `CLAUDE.md` configuration hierarchy: user-level (`~/.claude/CLAUDE.md`), project-level (`.claude/CLAUDE.md` or root `CLAUDE.md`), and directory-level (subdirectory `CLAUDE.md` files)
  - That user-level settings apply only to that user — instructions in `~/.claude/CLAUDE.md` are not shared with teammates via version control
  - The `@import` syntax for referencing external files to keep `CLAUDE.md` modular (e.g., importing specific standards files relevant to each package)
  - `.claude/rules/` directory for organizing topic-specific rule files as an alternative to a monolithic `CLAUDE.md`
  - **`[NEW in v1.2]`** Permission rules in Claude Code settings files and Claude Code hooks as enforced configuration
- **Skills in:**
  - Diagnosing configuration hierarchy issues (e.g., a new team member not receiving instructions because they're in user-level rather than project-level configuration)
  - Using `@import` to selectively include relevant standards files in each package's `CLAUDE.md` based on maintainer domain knowledge
  - Splitting large `CLAUDE.md` files into focused topic-specific files in `.claude/rules/` (e.g., `testing.md`, `api-conventions.md`, `deployment.md`)
  - Using the `/memory` command to verify which memory files are loaded and diagnose inconsistent behavior across sessions
  - **`[NEW in v1.2]`** Choosing among `CLAUDE.md` instructions, settings permission rules, and hooks based on whether a requirement is a preference, a prohibition, or an action that must run every time

#### Task Statement 3.2: Create and configure custom slash commands and skills
- **Knowledge of:**
  - Project-scoped commands in `.claude/commands/` (shared via version control) vs user-scoped commands in `~/.claude/commands/` (personal)
  - Skills in `.claude/skills/` with `SKILL.md` files that support frontmatter configuration including `context: fork`, `allowed-tools`, and `argument-hint`
  - The `context: fork` frontmatter option for running skills in an isolated sub-agent context, preventing skill outputs from polluting the main conversation
  - Personal skill customization: creating personal variants in `~/.claude/skills/` with different names to avoid affecting teammates
- **Skills in:**
  - Creating project-scoped slash commands in `.claude/commands/` for team-wide availability via version control
  - Using `context: fork` to isolate skills that produce verbose output (e.g., codebase analysis) or exploratory context (e.g., brainstorming alternatives) from the main session
  - Configuring `allowed-tools` in skill frontmatter to restrict tool access during skill execution (e.g., limiting to file write operations to prevent destructive actions)
  - Using `argument-hint` frontmatter to prompt developers for required parameters when they invoke the skill without arguments
  - Choosing between skills (on-demand invocation for task-specific workflows) and `CLAUDE.md` (always-loaded universal standards)

#### Task Statement 3.3: Apply path-specific rules for conditional convention loading
- **Knowledge of:**
  - `.claude/rules/` files with YAML frontmatter `paths` fields containing glob patterns for conditional rule activation
  - How path-scoped rules load only when editing matching files, reducing irrelevant context and token usage
  - The advantage of glob-pattern rules over directory-level `CLAUDE.md` files for conventions that span multiple directories (e.g., test files spread throughout a codebase)
- **Skills in:**
  - Creating `.claude/rules/` files with YAML frontmatter path scoping (e.g., `paths: ["terraform/**/*"]`) so rules load only when editing matching files
  - Using glob patterns in path-specific rules to apply conventions to files by type regardless of directory location (e.g., `**/*.test.tsx` for all test files)
  - Choosing path-specific rules over subdirectory `CLAUDE.md` files when conventions must apply to files spread across the codebase

#### Task Statement 3.4: Determine when to use plan mode vs direct execution
- **Knowledge of:**
  - Plan mode is designed for complex tasks involving large-scale changes, multiple valid approaches, architectural decisions, and multi-file modifications
  - Direct execution is appropriate for simple, well-scoped changes (e.g., adding a single validation check to one function)
  - Plan mode enables safe codebase exploration and design before committing to changes, preventing costly rework
  - The `Explore` subagent for isolating verbose discovery output and returning summaries to preserve main conversation context
- **Skills in:**
  - Selecting plan mode for tasks with architectural implications (e.g., microservice restructuring, library migrations affecting 45+ files, choosing between integration approaches with different infrastructure requirements)
  - Selecting direct execution for well-understood changes with clear scope (e.g., a single-file bug fix with a clear stack trace, adding a date validation conditional)
  - Using the `Explore` subagent for verbose discovery phases to prevent context window exhaustion during multi-phase tasks
  - Combining plan mode for investigation with direct execution for implementation (e.g., planning a library migration, then executing the planned approach)

#### Task Statement 3.5: Apply iterative refinement techniques for progressive improvement
- **Knowledge of:**
  - Concrete input/output examples as the most effective way to communicate expected transformations when prose descriptions are interpreted inconsistently
  - Test-driven iteration: writing test suites first, then iterating by sharing test failures to guide progressive improvement
  - The interview pattern: having Claude ask questions to surface considerations the developer may not have anticipated before implementing
  - When to provide all issues in a single message (interacting problems) versus fixing them sequentially (independent problems)
- **Skills in:**
  - Providing 2–3 concrete input/output examples to clarify transformation requirements when natural language descriptions produce inconsistent results
  - Writing test suites covering expected behavior, edge cases, and performance requirements before implementation, then iterating by sharing test failures
  - Using the interview pattern to surface design considerations (e.g., cache invalidation strategies, failure modes) before implementing solutions in unfamiliar domains
  - Providing specific test cases with example input and expected output to fix edge case handling (e.g., null values in migration scripts)
  - Addressing multiple interacting issues in a single detailed message when fixes interact, versus sequential iteration for independent issues

#### Task Statement 3.6: Integrate Claude Code into CI/CD pipelines
- **Knowledge of:**
  - The `-p` (or `--print`) flag for running Claude Code in non-interactive mode in automated pipelines
  - `--output-format json` and `--json-schema` CLI flags for enforcing structured output in CI contexts
  - `CLAUDE.md` as the mechanism for providing project context (testing standards, fixture conventions, review criteria) to CI-invoked Claude Code
  - Session context isolation: why the same Claude session that generated code is less effective at reviewing its own changes compared to an independent review instance
  - **`[NEW in v1.2]`** `--max-turns` and `--max-budget-usd` CLI flags for capping the number of agentic turns and the spend of a non-interactive run
  - **`[NEW in v1.2]`** `--system-prompt` and `--append-system-prompt` CLI flags: replacing or extending the default system prompt
  - **`[NEW in v1.2]`** `REVIEW.md` as repository instructions for code review only
- **Skills in:**
  - Running Claude Code in CI with the `-p` flag to prevent interactive input hangs
  - Using `--output-format json` with `--json-schema` to produce machine-parseable structured findings for automated posting as inline PR comments
  - Including prior review findings in context when re-running reviews after new commits, instructing Claude to report only new or still-unaddressed issues to avoid duplicate comments
  - Providing existing test files in context so test generation avoids suggesting duplicate scenarios already covered by the test suite
  - Documenting testing standards, valuable test criteria, and available fixtures in `CLAUDE.md` to improve test generation quality and reduce low-value test output
  - **`[NEW in v1.2]`** Setting turn and budget limits on automated pipeline runs so that Claude Code itself stops a run that would otherwise iterate or spend without bound
  - **`[NEW in v1.2]`** Using repository review instructions to tune what automated code review flags and skips

---

### Domain 4: Prompt Engineering & Structured Output (20% · 6 Task Statements)

#### Task Statement 4.1: Design prompts with explicit criteria to improve precision and reduce false positives
- **Knowledge of:**
  - The importance of explicit criteria over vague instructions (e.g., "flag comments only when claimed behavior contradicts actual code behavior" vs "check that comments are accurate")
  - How general instructions like "be conservative" or "only report high-confidence findings" fail to improve precision compared to specific categorical criteria
  - The impact of false positive rates on developer trust: high false positive categories undermine confidence in accurate categories
- **Skills in:**
  - Writing specific review criteria that define which issues to report (bugs, security) versus skip (minor style, local patterns) rather than relying on confidence-based filtering
  - Temporarily disabling high false-positive categories to restore developer trust while improving prompts for those categories
  - Defining explicit severity criteria with concrete code examples for each severity level to achieve consistent classification

#### Task Statement 4.2: Apply few-shot prompting to improve output consistency and quality
- **Knowledge of:**
  - Few-shot examples as the most effective technique for achieving consistently formatted, actionable output when detailed instructions alone produce inconsistent results
  - The role of few-shot examples in demonstrating ambiguous-case handling (e.g., tool selection for ambiguous requests, branch-level test coverage gaps)
  - How few-shot examples enable the model to generalize judgment to novel patterns rather than matching only pre-specified cases
  - The effectiveness of few-shot examples for reducing hallucination in extraction tasks (e.g., handling informal measurements, varied document structures)
- **Skills in:**
  - Creating 2–4 targeted few-shot examples for ambiguous scenarios that show reasoning for why one action was chosen over plausible alternatives
  - Including few-shot examples that demonstrate specific desired output format (location, issue, severity, suggested fix) to achieve consistency
  - Providing few-shot examples distinguishing acceptable code patterns from genuine issues to reduce false positives while enabling generalization
  - Using few-shot examples to demonstrate correct handling of varied document structures (inline citations vs bibliographies, methodology sections vs embedded details)
  - Adding few-shot examples showing correct extraction from documents with varied formats to address empty/null extraction of required fields

#### Task Statement 4.3: Enforce structured output using tool use and JSON schemas
- **Knowledge of:**
  - Tool use (`tool_use`) with JSON schemas as the most reliable approach for guaranteed schema-compliant structured output, eliminating JSON syntax errors
  - The distinction between `tool_choice: "auto"` (model may return text instead of calling a tool), `"any"` (model must call a tool but can choose which), and forced tool selection (model must call a specific named tool)
  - That strict JSON schemas via tool use eliminate syntax errors but do not prevent semantic errors (e.g., line items that don't sum to total, values in wrong fields)
  - Schema design considerations: required vs optional fields, enum fields with `"other"` + detail string patterns for extensible categories
- **Skills in:**
  - Defining extraction tools with JSON schemas as input parameters and extracting structured data from the `tool_use` response
  - Setting `tool_choice: "any"` to guarantee structured output when multiple extraction schemas exist and the document type is unknown
  - Forcing a specific tool with `tool_choice: {"type": "tool", "name": "extract_metadata"}` to ensure a particular extraction runs before enrichment steps
  - Designing schema fields as optional (nullable) when source documents may not contain the information, preventing the model from fabricating values to satisfy required fields
  - Adding enum values like `"unclear"` for ambiguous cases and `"other"` + detail fields for extensible categorization
  - Including format normalization rules in prompts alongside strict output schemas to handle inconsistent source formatting

#### Task Statement 4.4: Implement validation, retry, and feedback loops for extraction quality
- **Knowledge of:**
  - Retry-with-error-feedback: appending specific validation errors to the prompt on retry to guide the model toward correction
  - The limits of retry: retries are ineffective when the required information is simply absent from the source document (vs format or structural errors)
  - Feedback loop design: tracking which code constructs trigger findings (`detected_pattern` field) to enable systematic analysis of dismissal patterns
  - The difference between semantic validation errors (values don't sum, wrong field placement) and schema syntax errors (eliminated by tool use)
- **Skills in:**
  - Implementing follow-up requests that include the original document, the failed extraction, and specific validation errors for model self-correction
  - Identifying when retries will be ineffective (e.g., information exists only in an external document not provided) versus when they will succeed (format mismatches, structural output errors)
  - Adding `detected_pattern` fields to structured findings to enable analysis of false positive patterns when developers dismiss findings
  - Designing self-correction validation flows: extracting `"calculated_total"` alongside `"stated_total"` to flag discrepancies, adding `"conflict_detected"` booleans for inconsistent source data

#### Task Statement 4.5: Design efficient batch processing strategies
- **Knowledge of:**
  - The Message Batches API: 50% cost savings, up to 24-hour processing window, no guaranteed latency SLA
  - Batch processing is appropriate for non-blocking, latency-tolerant workloads (overnight reports, weekly audits, nightly test generation) and inappropriate for blocking workflows (pre-merge checks)
  - The batch API does not support multi-turn tool calling within a single request (cannot execute tools mid-request and return results)
  - `custom_id` fields for correlating batch request/response pairs
- **Skills in:**
  - Matching API approach to workflow latency requirements: synchronous API for blocking pre-merge checks, batch API for overnight/weekly analysis
  - Calculating batch submission frequency based on SLA constraints (e.g., 4-hour windows to guarantee 30-hour SLA with 24-hour batch processing)
  - Handling batch failures: resubmitting only failed documents (identified by `custom_id`) with appropriate modifications (e.g., chunking documents that exceeded context limits)
  - Using prompt refinement on a sample set before batch-processing large volumes to maximize first-pass success rates and reduce iterative resubmission costs

#### Task Statement 4.6: Design multi-instance and multi-pass review architectures
- **Knowledge of:**
  - Self-review limitations: a model retains reasoning context from generation, making it less likely to question its own decisions in the same session
  - Independent review instances (without prior reasoning context) are more effective at catching subtle issues than self-review instructions or extended thinking
  - Multi-pass review: splitting large reviews into per-file local analysis passes plus cross-file integration passes to avoid attention dilution and contradictory findings
- **Skills in:**
  - Using a second independent Claude instance to review generated code without the generator's reasoning context
  - Splitting large multi-file reviews into focused per-file passes for local issues plus separate integration passes for cross-file data flow analysis
  - Running verification passes where the model self-reports confidence alongside each finding to enable calibrated review routing

---

### Domain 5: Context Management & Reliability (15% · 6 Task Statements)

#### Task Statement 5.1: Manage conversation context to preserve critical information across long interactions
- **Knowledge of:**
  - Progressive summarization risks: condensing numerical values, percentages, dates, and customer-stated expectations into vague summaries
  - The "lost in the middle" effect: models reliably process information at the beginning and end of long inputs but may omit findings from middle sections
  - How tool results accumulate in context and consume tokens disproportionately to their relevance (e.g., 40+ fields per order lookup when only 5 are relevant)
  - The importance of passing complete conversation history in subsequent API requests to maintain conversational coherence
  - **`[NEW in v1.2]`** Sliding windows over conversation history and retrieved results, and the context that tool definitions consume
- **Skills in:**
  - Extracting transactional facts (amounts, dates, order numbers, statuses) into a persistent "case facts" block included in each prompt, outside summarized history
  - Extracting and persisting structured issue data (order IDs, amounts, statuses) into a separate context layer for multi-issue sessions
  - Trimming verbose tool outputs to only relevant fields before they accumulate in context (e.g., keeping only return-relevant fields from order lookups)
  - Placing key findings summaries at the beginning of aggregated inputs and organizing detailed results with explicit section headers to mitigate position effects
  - Requiring subagents to include metadata (dates, source locations, methodological context) in structured outputs to support accurate downstream synthesis
  - Modifying upstream agents to return structured data (key facts, citations, relevance scores) instead of verbose content and reasoning chains when downstream agents have limited context budgets

#### Task Statement 5.2: Design effective escalation and ambiguity resolution patterns
- **Knowledge of:**
  - Appropriate escalation triggers: customer requests for a human, policy exceptions/gaps (not just complex cases), and inability to make meaningful progress
  - The distinction between escalating immediately when a customer explicitly demands it versus offering to resolve when the issue is straightforward
  - Why sentiment-based escalation and self-reported confidence scores are unreliable proxies for actual case complexity
  - How multiple customer matches require clarification (requesting additional identifiers) rather than heuristic selection
- **Skills in:**
  - Adding explicit escalation criteria with few-shot examples to the system prompt demonstrating when to escalate versus resolve autonomously
  - Honoring explicit customer requests for human agents immediately without first attempting investigation
  - Acknowledging frustration while offering resolution when the issue is within the agent's capability, escalating only if the customer reiterates their preference
  - Escalating when policy is ambiguous or silent on the customer's specific request (e.g., competitor price matching when policy only addresses own-site adjustments)
  - Instructing the agent to ask for additional identifiers when tool results return multiple matches, rather than selecting based on heuristics

#### Task Statement 5.3: Implement error propagation strategies across multi-agent systems
- **Knowledge of:**
  - Structured error context (failure type, attempted query, partial results, alternative approaches) as enabling intelligent coordinator recovery decisions
  - The distinction between access failures (timeouts needing retry decisions) and valid empty results (successful queries with no matches)
  - Why generic error statuses ("search unavailable") hide valuable context from the coordinator
  - Why silently suppressing errors (returning empty results as success) or terminating entire workflows on single failures are both anti-patterns
- **Skills in:**
  - Returning structured error context including failure type, what was attempted, partial results, and potential alternatives to enable coordinator recovery
  - Distinguishing access failures from valid empty results in error reporting so the coordinator can make appropriate decisions
  - Having subagents implement local recovery for transient failures and only propagate errors they cannot resolve, including what was attempted and partial results
  - Structuring synthesis output with coverage annotations indicating which findings are well-supported versus which topic areas have gaps due to unavailable sources

#### Task Statement 5.4: Manage context effectively in large codebase exploration
- **Knowledge of:**
  - Context degradation in extended sessions: models start giving inconsistent answers and referencing "typical patterns" rather than specific classes discovered earlier
  - The role of scratchpad files for persisting key findings across context boundaries
  - Subagent delegation for isolating verbose exploration output while the main agent coordinates high-level understanding
  - Structured state persistence for crash recovery: each agent exports state to a known location, and the coordinator loads a manifest on resume
- **Skills in:**
  - Spawning subagents to investigate specific questions (e.g., "find all test files," "trace refund flow dependencies") while the main agent preserves high-level coordination
  - Having agents maintain scratchpad files recording key findings, referencing them for subsequent questions to counteract context degradation
  - Summarizing key findings from one exploration phase before spawning sub-agents for the next phase, injecting summaries into initial context
  - Designing crash recovery using structured agent state exports (manifests) that the coordinator loads on resume and injects into agent prompts
  - Using `/compact` to reduce context usage during extended exploration sessions when context fills with verbose discovery output

#### Task Statement 5.5: Design human review workflows and confidence calibration
- **Knowledge of:**
  - The risk that aggregate accuracy metrics (e.g., 97% overall) may mask poor performance on specific document types or fields
  - Stratified random sampling for measuring error rates in high-confidence extractions and detecting novel error patterns
  - Field-level confidence scores calibrated using labeled validation sets for routing review attention
  - The importance of validating accuracy by document type and field segment before automating high-confidence extractions
- **Skills in:**
  - Implementing stratified random sampling of high-confidence extractions for ongoing error rate measurement and novel pattern detection
  - Analyzing accuracy by document type and field to verify consistent performance across all segments before reducing human review
  - Having models output field-level confidence scores, then calibrating review thresholds using labeled validation sets
  - Routing extractions with low model confidence or ambiguous/contradictory source documents to human review, prioritizing limited reviewer capacity

#### Task Statement 5.6: Preserve information provenance and handle uncertainty in multi-source synthesis
- **Knowledge of:**
  - How source attribution is lost during summarization steps when findings are compressed without preserving claim-source mappings
  - The importance of structured claim-source mappings that the synthesis agent must preserve and merge when combining findings
  - How to handle conflicting statistics from credible sources: annotating conflicts with source attribution rather than arbitrarily selecting one value
  - Temporal data: requiring publication/collection dates in structured outputs to prevent temporal differences from being misinterpreted as contradictions
- **Skills in:**
  - Requiring subagents to output structured claim-source mappings (source URLs, document names, relevant excerpts) that downstream agents preserve through synthesis
  - Structuring reports with explicit sections distinguishing well-established findings from contested ones, preserving original source characterizations and methodological context
  - Completing document analysis with conflicting values included and explicitly annotated, letting the coordinator decide how to reconcile before passing to synthesis
  - Requiring subagents to include publication or data collection dates in structured outputs to enable correct temporal interpretation
  - Rendering different content types appropriately in synthesis outputs — financial data as tables, news as prose, technical findings as structured lists — rather than converting everything to a uniform format

---

## 5. All 6 Official Exam Scenarios

During each exam sitting, **4 Exam Scenarios are randomly drawn from this bank of 6** (§5, [v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).

| # | Exam Scenario | Production Context & Tech Stack | Key Constraints / Targets | Official Primary Domains | Key Task Statements (Mapped) | Official Sample Qs |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| **1** | **Customer Support Resolution Agent** | **Claude Agent SDK** agent handling high-ambiguity requests (returns, billing disputes, account issues). Custom **MCP tools**: `get_customer`, `lookup_order`, `process_refund`, `escalate_to_human`. | Target **80%+ first-contact resolution** while knowing when to escalate; deterministic identity verification before refunds; policy thresholds (e.g., >$500); multi-concern requests; structured handoffs lacking transcripts. | D1, D2, D5 | 1.1, 1.4, 1.5, 2.1, 2.2, 2.3, 5.1, 5.2 | **Q1, Q2, Q3** |
| **2** | **Code Generation with Claude Code** | **Claude Code** accelerating development: code generation, refactoring, debugging, documentation. Custom slash commands, `CLAUDE.md` hierarchies, `.claude/rules/`, skills, plan mode vs direct execution. | Shared team conventions via VCS vs personal config; conditional loading across scattered files (`**/*.test.tsx`); plan mode for architectural migrations vs direct execution for scoped fixes; enforced permissions/hooks. | D3, D5 | 1.7, 3.1, 3.2, 3.3, 3.4, 3.5, 5.4 | **Q4, Q5, Q6** |
| **3** | **Multi-Agent Research System** | **Claude Agent SDK** coordinator delegating to specialized subagents: web search, document analysis, synthesis, and report generation. Spawning via `Task` tool + `allowedTools: ["Task"]` + `AgentDefinition`. | Comprehensive, **cited reports**; isolated subagent contexts; avoid overly narrow decomposition; parallel `Task` tool calls; structured error propagation & coverage gaps; claim-source provenance & conflicting/temporal data. | D1, D2, D5 | 1.2, 1.3, 2.1, 2.2, 2.3, 5.1, 5.3, 5.6 | **Q7, Q8, Q9** |
| **4** | **Developer Productivity with Claude** | **Claude Agent SDK** tools helping engineers explore unfamiliar codebases, understand legacy systems, generate boilerplate, automate repetitive tasks. Built-in tools (`Read`, `Write`, `Edit`, `Bash`, `Grep`, `Glob`) + **MCP servers** (`.mcp.json`, `~/.claude.json`, MCP resources). | Large-codebase context degradation; scratchpad files & crash-recovery manifests; `/compact`; `--resume` & `fork_session`; adaptive task decomposition; MCP tool description clarity vs built-in `Grep`; community vs custom MCP servers. | D2, D3, D1 *(+ D5 5.4 in practice)* | 1.6, 1.7, 2.4, 2.5, 3.1, 3.2, 3.4, 5.4 | **None (0)** ⚠️ |
| **5** | **Claude Code for Continuous Integration** | **Claude Code CLI** in **CI/CD pipelines**: automated code reviews, test case generation, PR feedback (`-p`/`--print`, `--output-format json`, `--json-schema`, `--max-turns`, `--max-budget-usd`, `--system-prompt`, `--append-system-prompt`, `REVIEW.md`). | Non-interactive execution; actionable feedback & **low false positives**; independent review instance vs self-review; multi-pass per-file + cross-file review; dedupe prior PR findings; **Message Batches API** for overnight vs sync for pre-merge. | D3, D4 | 1.6, 3.6, 4.1, 4.2, 4.4, 4.5, 4.6 | **Q10, Q11, Q12** |
| **6** | **Structured Data Extraction** | **Claude API** (`tool_use` + JSON Schema, `tool_choice`), Pydantic validation, Message Batches API. Extracts structured records from unstructured documents for downstream systems. | Eliminate syntax errors vs catch **semantic errors**; nullable/optional fields prevent fabrication; `"other"` + detail string enums; retry-with-error-feedback limits; calibrated field-level confidence & stratified sampling; document-type accuracy segmentation. | D4, D5 | 2.3, 4.2, 4.3, 4.4, 4.5, 5.5, 5.6 | **None (0)** ⚠️ |

> **Critical Content Gap in Official Material:** Scenarios **4** (*Developer Productivity with Claude*) and **6** (*Structured Data Extraction*) have **zero** official sample questions in the v1.2 Exam Guide. Intercept's **Tests** and **Mock Exam** bank must explicitly over-index on creating realistic scenario items for Scenarios 4 and 6 so **Learners** never encounter them cold.

---

## 6. Official Preparation Exercises (Section 8) & Scope Boundaries (Section 17)

### 4 Official Preparation Exercises (Blueprint for Interactive Widgets)

| Exercise | Objective | Core Hands-On Mechanics | Domains Reinforced |
| :---: | :--- | :--- | :--- |
| **Ex. 1** | Multi-Tool Agent with Escalation Logic | 3–4 MCP tools with 2 intentionally similar; `stop_reason` loop; `errorCategory`/`isRetryable` errors; threshold hook redirecting to escalation; multi-concern decomposition | D1, D2, D5 |
| **Ex. 2** | Claude Code Team Workflow Config | Project `CLAUDE.md`; `.claude/rules/` YAML frontmatter globs; `.claude/skills/` with `context: fork` + `allowed-tools`; `.mcp.json` `${ENV}` + `~/.claude.json`; plan mode vs direct execution | D3, D2 |
| **Ex. 3** | Structured Data Extraction Pipeline | JSON Schema w/ required/optional/nullable/`"other"` + detail; Pydantic validation-retry loop (resolvable vs absent data); few-shot format variety; 100-doc Message Batches API + `custom_id` SLA calc; field-level confidence & accuracy segmentation | D4, D5 |
| **Ex. 4** | Multi-Agent Research Pipeline | Coordinator w/ `allowedTools: ["Task"]` & explicit context passing; parallel `Task` tool calls + latency comparison; structured claim/excerpt/source/date outputs; timeout error propagation w/ coverage gap annotation; conflicting credible sources | D1, D2, D5 |

### Appendix: In-Scope Additions vs. All 16 Out-of-Scope Topics

**New / Updated In-Scope Bullets in v1.2 (§17):**
- `Claude Code enforcement and CI/CD controls: settings permissions, hooks, turn and spend limits, system prompt flags, REVIEW.md`
- `Context window optimization: trimming verbose tool outputs, structured fact extraction, position-aware input ordering, sliding windows, tool definition size`

**Explicitly Out-of-Scope Topics (§17 — Do *Not* Teach as Core Exam Material):**
1. Fine-tuning Claude models or training custom models
2. Claude API authentication, billing, or account management
3. Detailed implementation of specific programming languages or frameworks (beyond tool/schema configuration)
4. Deploying or hosting MCP servers (infrastructure, networking, container orchestration)
5. Claude's internal architecture, training process, or model weights
6. Constitutional AI, RLHF, or safety training methodologies
7. Embedding models or vector database implementation details
8. Computer use (browser automation, desktop interaction)
9. Vision/image analysis capabilities
10. Streaming API implementation or server-sent events
11. Rate limiting, quotas, or API pricing calculations
12. OAuth, API key rotation, or authentication protocol details
13. Specific cloud provider configurations (AWS, GCP, Azure)
14. Performance benchmarking or model comparison metrics
15. Prompt caching implementation details (beyond knowing it exists)
16. Token counting algorithms or tokenization specifics

---

## 7. All 12 Official Sample Questions & Distractor Pattern Analysis

Extracted verbatim (punctuation normalized) from §9 of the [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

### Scenario 1: Customer Support Resolution Agent

**Q1** *(Task 1.4 — Enforcement vs Prompt Guidance)*
- **Stem:** Production data shows that in 12% of cases, your agent skips `get_customer` entirely and calls `lookup_order` using only the customer's stated name, occasionally leading to misidentified accounts and incorrect refunds. What change would most effectively address this reliability issue?
- **A.** Add a programmatic prerequisite that blocks `lookup_order` and `process_refund` calls until `get_customer` has returned a verified customer ID.
- **B.** Enhance the system prompt to state that customer verification via `get_customer` is mandatory before any order operations.
- **C.** Add few-shot examples showing the agent always calling `get_customer` first, even when customers volunteer order details.
- **D.** Implement a routing classifier that analyzes each request and enables only the subset of tools appropriate for that request type.
- **Correct: A.** Programmatic enforcement gives deterministic guarantees for financial logic; B & C remain probabilistic; D solves tool availability, not ordering.

**Q2** *(Task 2.1 — Tool Descriptions)*
- **Stem:** Production logs show the agent frequently calls `get_customer` when users ask about orders (e.g., "check my order #12345"), instead of calling `lookup_order`. Both tools have minimal descriptions ("Retrieves customer information" / "Retrieves order details") and accept similar identifier formats. What's the most effective first step to improve tool selection reliability?
- **A.** Add few-shot examples to the system prompt demonstrating correct tool selection patterns, with 5–8 examples showing order-related queries routing to `lookup_order`.
- **B.** Expand each tool's description to include input formats it handles, example queries, edge cases, and boundaries explaining when to use it versus similar tools.
- **C.** Implement a routing layer that parses user input before each turn and pre-selects the appropriate tool based on detected keywords and identifier patterns.
- **D.** Consolidate both tools into a single `lookup_entity` tool that accepts any identifier and internally determines which backend to query.
- **Correct: B.** Tool descriptions are the primary selection mechanism; low-effort/high-leverage root-cause fix. A adds token overhead; C bypasses LLM reasoning (over-engineered); D is valid long-term but too heavy as a *first step*.

**Q3** *(Task 5.2 — Escalation Calibration)*
- **Stem:** Your agent achieves 55% first-contact resolution, well below the 80% target. Logs show it escalates straightforward cases (standard damage replacements with photo evidence) while attempting to autonomously handle complex situations requiring policy exceptions. What's the most effective way to improve escalation calibration?
- **A.** Add explicit escalation criteria to your system prompt with few-shot examples demonstrating when to escalate versus resolve autonomously.
- **B.** Have the agent self-report a confidence score (1–10) before each response and automatically route requests to humans when confidence falls below a threshold.
- **C.** Deploy a separate classifier model trained on historical tickets to predict which requests need escalation before the main agent begins processing.
- **D.** Implement sentiment analysis to detect customer frustration levels and automatically escalate when negative sentiment exceeds a threshold.
- **Correct: A.** Proportionate first response fixing unclear decision boundaries. B fails because self-reported confidence is poorly calibrated; C over-engineers before prompt optimization; D confuses frustration sentiment with case complexity.

### Scenario 2: Code Generation with Claude Code

**Q4** *(Task 3.2 — Slash Command Scope)*
- **Stem:** You want to create a custom `/review` slash command that runs your team's standard code review checklist. This command should be available to every developer when they clone or pull the repository. Where should you create this command file?
- **A.** In the `.claude/commands/` directory in the project repository
- **B.** In `~/.claude/commands/` in each developer's home directory
- **C.** In the `CLAUDE.md` file at the project root
- **D.** In a `.claude/config.json` file with a commands array
- **Correct: A.** Project-scoped, version-controlled. B is personal only; C is instructions/context, not commands; D is a fabricated non-existent feature.

**Q5** *(Task 3.4 — Plan Mode vs Direct Execution)*
- **Stem:** You've been assigned to restructure the team's monolithic application into microservices. This will involve changes across dozens of files and requires decisions about service boundaries and module dependencies. Which approach should you take?
- **A.** Enter plan mode to explore the codebase, understand dependencies, and design an implementation approach before making changes.
- **B.** Start with direct execution and make changes incrementally, letting the implementation reveal the natural service boundaries.
- **C.** Use direct execution with comprehensive upfront instructions detailing exactly how each service should be structured.
- **D.** Begin in direct execution mode and only switch to plan mode if you encounter unexpected complexity during implementation.
- **Correct: A.** Plan mode fits large, architectural, multi-file ambiguity. B risks rework; C assumes unverified knowledge without exploration; D ignores already-known complexity.

**Q6** *(Task 3.3 — Path-Specific Rules)*
- **Stem:** Your codebase has distinct areas with different coding conventions: React components use functional style with hooks, API handlers use async/await with specific error handling, and database models follow a repository pattern. Test files are spread throughout the codebase alongside the code they test (e.g., `Button.test.tsx` next to `Button.tsx`), and you want all tests to follow the same conventions regardless of location. What's the most maintainable way to ensure Claude automatically applies the correct conventions when generating code?
- **A.** Create rule files in `.claude/rules/` with YAML frontmatter specifying glob patterns to conditionally apply conventions based on file paths
- **B.** Consolidate all conventions in the root `CLAUDE.md` file under headers for each area, relying on Claude to infer which section applies
- **C.** Create skills in `.claude/skills/` for each code type that include the relevant conventions in their `SKILL.md` files
- **D.** Place a separate `CLAUDE.md` file in each subdirectory containing that area's specific conventions
- **Correct: A.** Glob-pattern rules (e.g., `**/*.test.tsx`) apply deterministically regardless of directory. B relies on inference; C is on-demand, not automatic by path; D is directory-bound.

### Scenario 3: Multi-Agent Research System

**Q7** *(Task 1.2 — Coordinator Task Decomposition)*
- **Stem:** After running the system on the topic "impact of AI on creative industries," you observe that each subagent completes successfully: the web search agent finds relevant articles, the document analysis agent summarizes papers correctly, and the synthesis agent produces coherent output. However, the final reports cover only visual arts, completely missing music, writing, and film production. When you examine the coordinator's logs, you see it decomposed the topic into three subtasks: "AI in digital art creation," "AI in graphic design," and "AI in photography." What is the most likely root cause?
- **A.** The synthesis agent lacks instructions for identifying coverage gaps in the findings it receives from other agents.
- **B.** The coordinator agent's task decomposition is too narrow, resulting in subagent assignments that don't cover all relevant domains of the topic.
- **C.** The web search agent's queries are not comprehensive enough and need to be expanded to cover more creative industry sectors.
- **D.** The document analysis agent is filtering out sources related to non-visual creative industries due to overly restrictive relevance criteria.
- **Correct: B.** Logs directly pinpoint coordinator scope decomposition; A, C, D blame downstream subagents performing correctly inside their assigned scope.

**Q8** *(Task 2.2 / 5.3 — Error Propagation)*
- **Stem:** The web search subagent times out while researching a complex topic. You need to design how this failure information flows back to the coordinator agent. Which error propagation approach best enables intelligent recovery?
- **A.** Return structured error context to the coordinator including the failure type, the attempted query, any partial results, and potential alternative approaches.
- **B.** Implement automatic retry logic with exponential backoff within the subagent, returning a generic "search unavailable" status only after all retries are exhausted.
- **C.** Catch the timeout within the subagent and return an empty result set marked as successful.
- **D.** Propagate the timeout exception directly to a top-level handler that terminates the entire research workflow.
- **Correct: A.** Preserves recovery decision context. B hides context behind a generic string; C silently suppresses failure as valid empty; D kills the whole workflow unnecessarily.

**Q9** *(Task 2.3 — Scoped Cross-Role Tooling)*
- **Stem:** During testing, you observe that the synthesis agent frequently needs to verify specific claims while combining findings. Currently, when verification is needed, the synthesis agent returns control to the coordinator, which invokes the web search agent, then re-invokes synthesis with results. This adds 2–3 round trips per task and increases latency by 40%. Your evaluation shows that 85% of these verifications are simple fact-checks (dates, names, statistics) while 15% require deeper investigation. What's the most effective approach to reduce overhead while maintaining system reliability?
- **A.** Give the synthesis agent a scoped `verify_fact` tool for simple lookups, while complex verifications continue delegating to the web search agent through the coordinator.
- **B.** Have the synthesis agent accumulate all verification needs and return them as a batch to the coordinator at the end of its pass, which then sends them all to the web search agent at once.
- **C.** Give the synthesis agent access to all web search tools so it can handle any verification need directly without round-trips through the coordinator.
- **D.** Have the web search agent proactively cache extra context around each source during initial research, anticipating what the synthesis agent might need to verify.
- **Correct: A.** Least privilege: handle the 85% fast path locally while preserving coordinator separation for the 15% complex path. B hits sequential dependencies; C over-provisions; D relies on speculative caching.

### Scenario 5: Claude Code for Continuous Integration

**Q10** *(Task 3.6 — Non-Interactive CI Flag)*
- **Stem:** Your pipeline script runs `claude "Analyze this pull request for security issues"` but the job hangs indefinitely. Logs indicate Claude Code is waiting for interactive input. What's the correct approach to run Claude Code in an automated pipeline?
- **A.** Add the `-p` flag: `claude -p "Analyze this pull request for security issues"`
- **B.** Set the environment variable `CLAUDE_HEADLESS=true` before running the command
- **C.** Redirect stdin from `/dev/null`: `claude "Analyze this pull request for security issues" < /dev/null`
- **D.** Add the `--batch` flag: `claude --batch "Analyze this pull request for security issues"`
- **Correct: A.** `-p` / `--print` is the documented non-interactive mode. B & D invent fake features; C is an indirect Unix workaround.

**Q11** *(Task 4.5 — Message Batches API Latency Match)*
- **Stem:** Your team wants to reduce API costs for automated analysis. Currently, real-time Claude calls power two workflows: (1) a blocking pre-merge check that must complete before developers can merge, and (2) a technical debt report generated overnight for review the next morning. Your manager proposes switching both to the Message Batches API for its 50% cost savings. How should you evaluate this proposal?
- **A.** Use batch processing for the technical debt reports only; keep real-time calls for pre-merge checks.
- **B.** Switch both workflows to batch processing with status polling to check for completion.
- **C.** Keep real-time calls for both workflows to avoid batch result ordering issues.
- **D.** Switch both to batch processing with a timeout fallback to real-time if batches take too long.
- **Correct: A.** 50% savings come with up to 24h window and no SLA. B gambles blocking CI on "usually faster"; C misunderstands `custom_id`; D adds unnecessary fallback complexity.

**Q12** *(Task 1.6 / 4.6 — Multi-Pass Code Review)*
- **Stem:** A pull request modifies 14 files across the stock tracking module. Your single-pass review analyzing all files together produces inconsistent results: detailed feedback for some files but superficial comments for others, obvious bugs missed, and contradictory feedback — flagging a pattern as problematic in one file while approving identical code elsewhere in the same PR. How should you restructure the review?
- **A.** Split into focused passes: analyze each file individually for local issues, then run a separate integration-focused pass examining cross-file data flow.
- **B.** Require developers to split large PRs into smaller submissions of 3–4 files before the automated review runs.
- **C.** Switch to a higher-tier model with a larger context window to give all 14 files adequate attention in one pass.
- **D.** Run three independent review passes on the full PR and only flag issues that appear in at least two of the three runs.
- **Correct: A.** Fixes attention dilution directly. B pushes burden to humans; C assumes larger context window solves attention quality; D suppresses real intermittent bugs via consensus gating.

### Structural & Distractor Pattern Synthesis (Blueprint for Intercept Question Authoring)

Every official sample question shares a distinct **architect-judgment style**:
- **Stem structure:** Concrete production symptom + quantitative metric/log evidence (e.g., *"12% of cases"*, *"55% vs 80% target"*, *"85%/15% split"*, *"14 files"*, *"logs show..."*) + single-best-answer question (*"most effectively"*, *"most effective first step"*, *"most likely root cause"*).
- **Recurring distractor archetypes (7 patterns to replicate across Intercept Tests & Mock Exams):**
  1. **Probabilistic prompt patch vs. deterministic gate** (Q1 B/C)
  2. **Over-engineering / premature ML infrastructure** (Q1 D, Q2 C, Q3 C, Q11 D)
  3. **Mis-calibrated proxy** — self-reported confidence or sentiment instead of explicit criteria (Q3 B/D)
  4. **Plausible-sounding fabricated API/flag/config** — `.claude/config.json`, `CLAUDE_HEADLESS`, `--batch` (Q4 D, Q10 B/D)
  5. **Blaming the wrong agent/layer** — downstream subagents instead of coordinator (Q7 A/C/D)
  6. **Error suppression or nuclear termination** — silent empty success or full workflow abort (Q8 C/D)
  7. **Token/window brute force or misapplied tool scope** — bigger context window, full tool access, `CLAUDE.md` monolith instead of `.claude/rules/` (Q6 B/C/D, Q9 C, Q12 C/D)
- **Rationale style:** One concise paragraph justifying the winning option by root-cause fit *and* explicitly refuting **every single distractor** (A, B, C, D) in turn.
- **Key psychometric trap to avoid in Intercept:** Official samples put the correct answer at `A` **10/12 times (83%)** and `B` 2/12 times. Intercept's **Tests** and **Mock Exams** MUST randomize/balance answer slots uniformly (~25% each for A/B/C/D).

---

## 8. Discrepancies Between Third-Party Guides & Official v1.2 PDF

| Topic | Common Third-Party Claim | Official v1.2 PDF / Live FAQ Truth | Evidence |
| :--- | :--- | :--- | :--- |
| **Exam Code** | Frequently written `CCA-F` | Official code is **`CCAR-F`** | [v1.2 PDF §3](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf); [weclaudecode](https://weclaudecode.com/articles/ccar-f-exam-format-and-scoring) |
| **Item Format** | *"Multiple-choice and multiple-response items; each item states how many responses to select"* | **`Scenario-based multiple-choice items`** only; FAQ states *"multiple choice questions only"* | Stale in [dnacenta](https://github.com/dnacenta/claude-certified-architect), [Amey-Thakur](https://github.com/Amey-Thakur/CLAUDE-CERTIFICATIONS/blob/main/architect-foundations/README.md), [weclaudecode](https://weclaudecode.com/articles/ccar-f-exam-format-and-scoring), [tmtsolutions](https://www.tmtsolutions.tech/guides/ccar-f-study-guide), [credfarmer](https://credfarmer.com/certifications/claude-certified-architect-foundations), [agentcertprep](https://agentcertprep.com/blog/ccar-f-exam-domains-and-scenarios) |
| **v1.2 New Topics** | Claim *"CCAR-F: no change"* or reference only v1.1 (Nov 2026) | **6 new Knowledge bullets & 3 new Skills bullets** in **3.1, 3.6, and 5.1** (permissions/hooks enforcement, `--max-turns`, `--max-budget-usd`, `--system-prompt`, `--append-system-prompt`, `REVIEW.md`, sliding windows, tool definition context) | [PrepMyCert (Dec 16, 2026!)](https://www.prepmycert.com/blog/claude-certification-exam-changes-december-2026), [AI Cert Guides](https://aicertguides.com/blog/claude-exam-changes-december-2026), [Amey-Thakur](https://github.com/Amey-Thakur/CLAUDE-CERTIFICATIONS) |
| **Anthropic's Own Course Page** | [Velza](https://www.velza.com/blog/ccar-f-exam-guide-version-1-2) claimed Anthropic pages link *only* v1.2 | **Stale link found live:** [Skilljar CCAR-F Course Page](https://anthropic-partners.skilljar.com/claude-certified-architect-foundations-certification) still links to July 2026 **v1.0** (`1783542750`); v1.2 (`1796944047`) is linked from Partner Certifications hub | Directly fetched Dec 21, 2026 |
| **Exam Fee** | Older posts/snippets list **$99 USD** | **`$125 USD`** list price (increased from $99 effective **June 30, 2026**; $99 is now `CCAO-F`) | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Validity Period** | Older posts cite **6 months** | **`12 months`** from award date (pre-June 30, 2026 certs auto-extended) | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Question Count / Unscored Items** | Some blogs lump all 5 Claude exams at *"70 questions (60 scored, 10 unscored)"* | **`CCAR-F` is 60 questions** with no unscored items stated | [Skilljar FAQ](https://anthropic-partners.skilljar.com/page/faq-certifications) |
| **Passing Score** | Misread as *"72% raw"* | **Scaled 720** on 100–1,000 criterion-referenced scale (equated across forms) | [v1.2 PDF §10](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |
| **Domain 5 Scope Drift** | [tmtsolutions](https://www.tmtsolutions.tech/guides/ccar-f-study-guide) lists *"caching"* inside Domain 5 | Prompt caching **implementation details** are explicitly **Out-of-Scope** (§17, beyond knowing it exists) | [v1.2 PDF §17](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf) |

---

## 9. Proposed Mapping to Intercept's `Topic → Lesson → Test` Curriculum

Using [`GLOSSARY.md`](../../GLOSSARY.md) vocabulary strictly: **Learner**, **Exam Domain**, **Exam Scenario**, **Topic**, **Lesson**, **Test**, **Mock Exam**, **Widget**, **Tutor**, **Learner Memory**.

### Option Comparison for Ticket `#10`

| Design Option | Topics | Lesson → Test Pairs | Coverage | Tradeoff |
| :--- | :---: | :---: | :--- | :--- |
| **Option A: 5 Domain-Only Topics** | 5 | 30 Lessons + 30 Tests | 100% of 30 Task Statements; **Exam Scenarios** woven implicitly | Leaner, zero extra pairs, but weak explicit synthesis for **Scenarios 4 & 6** (no official samples) and cross-domain tradeoffs |
| **Option B (Recommended): 6 Topics (5 Exam Domains + 1 Exam Scenario Capstone)** | **6** | **36 Lessons + 36 Tests** | **100% of 30 Task Statements (1:1) + all 6 Exam Scenarios end-to-end** | Adds only 6 capstone synthesis pairs (~15–20% content lift); mirrors official Exam structure directly and closes the Scenario 4 & 6 sample gap |

### Recommended 6-Topic Blueprint (`6 Topics · 36 Lessons · 36 Tests`)

| Topic | Title | Blueprint Anchor | Lesson → Test Pairs | High-Leverage **Widget** Archetypes (Input to `#11`) |
| :---: | :--- | :--- | :---: | :--- |
| **Topic 1** | Agentic Architecture & Orchestration | **Exam Domain 1 (27%)** — Tasks 1.1–1.7 | **7** (1 per Task Statement) | `stop_reason` Loop Stepper; Coordinator–Subagent Context-Isolation Flow Graph; Parallel `Task` Spawner Timeline; `PostToolUse` Hook & Refund Gate Simulator; Prompt-Chaining vs Adaptive Plan Comparator; `--resume` / `fork_session` Branch Tree |
| **Topic 2** | Tool Design & MCP Integration | **Exam Domain 2 (18%)** — Tasks 2.1–2.5 | **5** (1 per Task Statement) | Ambiguous Tool-Description Router Sandbox; MCP `isError` / `errorCategory` / `isRetryable` Classifier; Agent Tool-Budget & `tool_choice` (`auto`/`any`/forced) Matrix; `.mcp.json` vs `~/.claude.json` & MCP Resource Explorer; Built-in Tool Picker (`Grep`/`Glob`/`Read`/`Edit`/`Write`/`Bash`) |
| **Topic 3** | Claude Code Configuration & Workflows | **Exam Domain 3 (20%)** — Tasks 3.1–3.6 *(incl. v1.2 additions)* | **6** (1 per Task Statement) | `CLAUDE.md` Hierarchy + Settings Permissions + Hooks Precedence Lab `[v1.2]`; `.claude/commands/` vs `.claude/skills/` (`context: fork`, `allowed-tools`) Inspector; `.claude/rules/` Glob-Matcher Sandbox; Plan Mode vs Direct Execution Classifier; Iterative Refinement Pattern Lab; CI/CD CLI Builder (`-p`, `--json-schema`, `--max-turns`, `--max-budget-usd`, `--system-prompt`, `REVIEW.md`) `[v1.2]` |
| **Topic 4** | Prompt Engineering & Structured Output | **Exam Domain 4 (20%)** — Tasks 4.1–4.6 | **6** (1 per Task Statement) | Precision Review Criteria & False-Positive Tuner; 2–4 Shot Ambiguity Lab; JSON Schema / `tool_use` / Nullable & `"other"+detail` Builder; Validation-Retry vs Absent-Data Simulator (`calculated_total` vs `stated_total`); Message Batches API SLA & `custom_id` Calculator; Independent Multi-Instance / Multi-Pass PR Review Visualizer |
| **Topic 5** | Context Management & Reliability | **Exam Domain 5 (15%)** — Tasks 5.1–5.6 *(incl. v1.2 additions)* | **6** (1 per Task Statement) | Context Budget, Trimming, Sliding Window & Tool-Definition Overhead Visualizer `[v1.2]`; Escalation Trigger & Multi-Match Matrix; Structured Error Propagation & Coverage-Gap Annotator; Scratchpad / Manifest Crash-Recovery & `/compact` Explorer; Confidence Calibration & Stratified Sampling Curve; Provenance Claim-Source Mapping & Conflict/Temporal Diff Table |
| **Topic 6** | The 6 Production Exam Scenarios | **Cross-Cutting Exam Scenarios 1–6** | **6** (1 per Exam Scenario) | Integrated multi-constraint architectural simulators mirroring the 4 official Preparation Exercises — *deepening Scenarios 4 & 6* where Anthropic published zero sample questions |

**Per-Lesson Test & Learner Memory Design:**
- Each **Lesson** pairs one interactive **Widget** (left pane) with **Tutor** coaching (right pane) anchored to the exact Task Statement's Knowledge & Skills bullets.
- Each **Test** immediately follows its **Lesson**: **3–5 scenario-based single-select MCQs** (matching v1.2 format, balanced A/B/C/D keys, explicit distractor-by-distractor rationale, weighted toward the 7 official distractor archetypes). Tag every question with `(examDomain, taskStatementId, examScenario, distractorArchetype)` so **Learner Memory** tracks granular mastery per Task Statement (e.g., `3.6: weak on --max-budget-usd vs --max-turns`), recurring misconception patterns (e.g., *"chooses prompt guidance over deterministic hook"*), and scenario readiness across all 6 Exam Scenarios.

### Recommended **Mock Exam** Specification

Matching [`GLOSSARY.md`](../../GLOSSARY.md) and CCAR-F v1.2:
- **Delivery Parameters:** **60 single-select scenario-based MCQs**, **120-minute countdown** (with optional warning at 60/30/10 min, pause disabled in strict simulation mode), **4 Exam Scenarios randomly sampled from 6** (~15 items per scenario, targeting blueprint proportions: D1 ~16, D2 ~11, D3 ~12, D4 ~12, D5 ~9).
- **Question Bank Sizing:** Minimum **90 curated original items** (15 per Exam Scenario) to guarantee every 4-scenario draw fills 60 items cleanly; target **180 items (30 per Exam Scenario)** for repeatable retakes with minimal item overlap. All 12 official Sample Questions should be tagged clearly as official warm-up items rather than silently blended into blind Mock Exams (and shuffled A/B/C/D!).
- **Score Report UI:** Replicate the real Pearson VUE report: Pass/Fail against a **scaled 720 / 1,000** benchmark indicator (explicitly labeled as *Intercept simulated scaled estimate — not official Pearson equating*), **percent-correct diagnostic bars per Exam Domain**, breakdown by **Exam Scenario**, and one-click **Tutor** remediation loop writing weak Task Statements into **Learner Memory**.

---

## 10. Open Questions & Verification Caveats

1. **Exact v1.2 cutover date:** Anthropic printed *"Effective December 2026"* without a calendar day; third parties observed the PDF upload on December 10, 2026 ([Velza](https://www.velza.com/blog/ccar-f-exam-guide-version-1-2)). No public cutover announcement has been published.
2. **Legacy multiple-response items during transition:** Although v1.2 and the live FAQ specify multiple-choice only, Anthropic has not explicitly posted whether Pearson's live CCAR-F item bank purged all legacy multiple-response items on December 10, 2026.
3. **Exact per-scenario item counts:** The guide confirms 60 items across 4 sampled scenarios and approximate domain weights, but does **not** guarantee an exact 15/15/15/15 split per scenario.
4. **Legal T&Cs PDFs:** The Skilljar page links to `Certification Terms and Conditions.pdf` and `Anthropic Certification Exam Policy.pdf`, which govern legal/misconduct enforcement rather than exam blueprint scope; review separately only if Intercept publishes compliance disclaimers.
