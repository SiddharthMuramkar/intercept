import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-5-5-01",
    pool: "test",
    lessonId: "lesson-5-5",
    scenarioId: "S6",
    scenarioBrief:
      "An agricultural crop-insurer extracts insured acreage caps, deductibles, and hail-rider effective dates from 50,000 policy packets each season.",
    artifactExhibit: {
      title: "Extraction Pilot Evaluation Summary",
      kind: "architecture_table",
      content: `Overall weighted accuracy (all docs, all fields): 97.2%
- Digital crop schedules (72% volume):  99.1%
- Standard endorsements (18% volume):   96.4%
- Scanned hail riders (6% volume):      82.0%
- Amended acreage addenda (4% volume):  68.0%`,
    },
    stem: "Leadership proposes removing all human review immediately because overall accuracy exceeds 97%. What architectural safeguard should you require first?",
    options: {
      A: "Automate everything immediately since a 97.2% overall average exceeds executive accuracy goals.",
      B: "Validate by document type and field first; keep weak rare segments in human-review queues.",
      C: "Drop amended acreage addenda from pilot reporting so they stop pulling down the headline score.",
      D: "Raise the global aggregate bar to 98% without slicing accuracy by document class or field.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-5-02",
    pool: "test",
    lessonId: "lesson-5-5",
    scenarioId: "S6",
    scenarioBrief:
      "A hospital radiology prior-authorization extractor pulls contrast-dosage values, ICD codes, and ordering-physician signatures from mixed clinical PDFs.",
    stem: "The team currently accepts every extracted field whose raw self-reported model confidence is >= 0.85, yet errors cluster heavily inside 'contrast_dosage_mg' even when Claude reports 0.91. How should review thresholds be set?",
    options: {
      A: "Ask Claude to rate raw confidence on a 1–100 integer scale without adjusting the cutoff.",
      B: "Apply one uniform 0.95 raw confidence cutoff across every field regardless of error rates.",
      C: "Drop confidence scores and send every third PDF sequentially to reviewers regardless of risk.",
      D: "Calibrate per-field review thresholds against a labeled validation set to focus reviewers.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-5-03",
    pool: "test",
    lessonId: "lesson-5-5",
    scenarioId: "S6",
    scenarioBrief:
      "A commercial real-estate firm abstracts renewal cap percentages from master leases and appended amendment riders for portfolio valuation.",
    stem: "During extraction, one rider states a 3.5% renewal cap while an undated side letter references a 5.0% cap, yet the model outputs 3.5% with high confidence. What routing rule handles this safely?",
    options: {
      A: "Route low-confidence, ambiguous, and conflicting documents to human review instead of tie-breaking.",
      B: "Always pick the lowest numeric cap percentage automatically whenever two lease documents disagree.",
      C: "Average conflicting figures (4.25%) so downstream spreadsheet schemas store a single float.",
      D: "Auto-approve whenever master lease confidence exceeds 0.90, ignoring conflicting side letters.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-5-5-04",
    pool: "test",
    lessonId: "lesson-5-5",
    scenarioId: "S6",
    scenarioBrief:
      "A customs brokerage deploys an automated HS-tariff classification pipeline where high-confidence extractions bypass human customs brokers entirely.",
    stem: "Six months post-launch, a carrier changes invoice layouts, silently degrading classification accuracy inside the 'high-confidence' auto-approved bucket with zero alerts firing. Which ongoing monitoring control catches this drift?",
    options: {
      A: "Audit only low-confidence flags, assuming high-confidence buckets remain permanently stable.",
      B: "Train an unsupervised clustering model to guess layout drift without reviewing real outputs.",
      C: "Sample high-confidence outputs via stratified random audits to measure real error drift.",
      D: "Run a single annual spot-check covering the top 10 highest-volume invoice formats only.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
