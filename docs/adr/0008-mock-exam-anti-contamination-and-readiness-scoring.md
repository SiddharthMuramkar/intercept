# Stratified Mock Exam Assembly, Anti-Contamination Exposure Tracking & Two-Signal Readiness Scoring

Intercept enforces the anti-contamination invariant between practice and exam readiness through three coupled design choices: (1) authoring the locked 120-item **Strict Mock Exam** bank (6 **Exam Scenarios** × 20 items) as two domain-balanced 10-item blocks per scenario and assembling each sitting as stratified `20 + 20 + 10 + 10` across four sampled **Exam Scenarios**; (2) separating the **Simulated Readiness Score** (100–1,000, derived exclusively from 100%-unseen **Strict Mock Exams** and calibrated conservatively at 75% blueprint-weighted accuracy → 720) from continuous per-**Exam Domain** practice mastery (**Mastery Bands**); and (3) tracking per-item delivery exposure in Postgres (`learner_item_exposure`) while withholding FSRS-7 `Again` penalties for unanswered items on timed-out or abandoned sittings.

## Considered Options

- **Uniform `15 × 4` draws from the 120-item pool:** Mathematically fails on Sitting #2 because Sitting #1 leaves `(20, 20, 5, 5, 5, 5)` fresh items, capping any 4-scenario Sitting #2 at 50 unseen items; expanding to 180 items (`6 × 30`) would grow v1 authoring scope by 50% unnecessarily, while two static fixed forms lose scenario-pairing randomization.
- **Naive linear scaling (`100 + 900 × p`) or literal 72% → 720:** `100 + 900 × p` maps 68.9% raw accuracy to 720, creating false pass confidence against Pearson VUE's criterion-referenced equating; anchoring 75% (45/60) → 720 preserves a ~3-point safety margin without inventing uncalibrated IRT item weights.
- **Blended provisional 100–1,000 readiness from Tests/Scenario Drills:** Rejected because retaking practice items could inflate a **Learner**'s simulated score past 720 without ever passing an unseen 60-item timed exam.
- **Penalizing all unanswered abandoned items as FSRS-7 `Again`:** Rejected because a mid-exam interruption would corrupt longitudinal **Learner Memory** across dozens of untouched **Concepts**; scoring unanswered items as 0 on the exam report while updating FSRS-7 only on answered items preserves both exam realism and memory fidelity.

## Consequences

- Curriculum CI must validate that the 120 **Strict Mock Exam** items satisfy the exact block domain budget (`32 D1 / 22 D2 / 24 D3 / 24 D4 / 18 D5`: four Type-A scenarios `(5,4,4,4,3)` split `(3,2,2,2,1)+(2,2,2,2,2)` and two Type-B scenarios `(6,3,4,4,3)` split `(3,2,2,2,1)+(3,1,2,2,2)`) so every complementary pair of sittings hits exact `16 / 11 / 12 / 12 / 9 = 60` blueprint proportions across all 6 **Exam Scenarios**.
- **Mock Exam** delivery must fetch stems on-demand (per item or per scenario section, never all 60 stems upfront) and record `learner_item_exposure` immediately upon delivery; any sitting requiring even one previously exposed item is forced into **Repeat Practice Mock** mode and excluded from **Simulated Readiness Score** rollups.
