# Immutable Curriculum Identity, Soft-Retirement Sync & Blueprint Versioning

Because **Learner Memory** (`learner_concept_state`, `concept_review_log`, `learner_misconceptions`), **Assessment Item** exposure (`learner_item_exposure`), and historical sittings (`test_attempts`, `mock_exam_sessions`) hold permanent foreign-key references to curriculum identifiers, Intercept assigns immutable semantic IDs to **Concepts** and **Misconceptions**, treats `item_id` as immutable across substantive edits via soft-retirement (`status: "draft" | "verified" | "retired"`) plus `supersedesId` lineage, runs a never-delete `curriculum:sync` deploy step, and tags **Mock Exam** sessions with `blueprint_version` so future **Exam Blueprint** revisions (e.g., CCAR-F v1.2 → v1.3/v2.0) never break **Learner Memory** or silently distort historical scores.

## Considered Options

- **Embedding Task Statement numbers in `concept_id` or mutating `item_id` in place:** Coupling `concept_id` to numbered **Task Statements** (e.g., `d1.t1_1.*`) forces risky primary-key migrations if Anthropic renumbers or splits competencies in a new **Exam Blueprint**; changing an **Assessment Item**'s answer key or scenario in place silently invalidates historical attempt reviews and corrupts `learner_item_exposure` anti-contamination tracking.
- **Hard-deleting retired curriculum records during deploy sync:** Breaks foreign-key integrity on historical `test_attempts`, `mock_exam_sessions`, and `concept_review_log` audit rows, or forces destructive history cascades.
- **Wiping Learner Memory on new Exam Blueprint versions (or keeping old readiness scores active):** Wiping memory punishes returning **Learners** by discarding valid FSRS-7 retention on unchanged **Concepts**, while leaving prior-blueprint **Simulated Readiness Scores** unflagged hides coverage gaps on newly added competencies.

## Consequences

- `concept_id` uses stable semantic dot-slugs (`d<1-5>.<area>.<atomic_skill>`) decoupled from **Task Statement** numbers (`taskStatementIds[]`, `examDomain`, and `blueprintVersion` remain updatable metadata), and `MIS-*` **Misconception** codes remain permanently unique with optional `replacedById[]` links when split or merged.
- Minor typo or formatting fixes keep the same `item_id` and bump `contentVersion`; any substantive change (answer-key change, **Exam Blueprint** canon update, or rewritten scenario) MUST transition the old `item_id` to `retired` and mint a new `item_id` referencing `supersedesId`.
- Deploy-time `curriculum:sync` strictly upserts active records and transitions omitted records to `retired` — never executing `DELETE` on curriculum tables referenced by **Learner** history — and excludes all **Assessment Item** stems, options, and `server-only` keys from `rag_chunks`.
- Every `mock_exam_sessions` row persists `blueprint_version`; shipping a new **Exam Blueprint** retains historical scores while automatically flagging prior-blueprint **Simulated Readiness Scores** as `Stale (CCAR-F v<old>)` without resetting intact FSRS-7 mastery on unchanged **Concepts**.
