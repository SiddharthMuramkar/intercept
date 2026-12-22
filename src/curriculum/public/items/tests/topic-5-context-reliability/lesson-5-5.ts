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
      A: "Proceed with full automation because a 97.2% average meets executive accuracy targets across the combined batch.",
      B: "Validate accuracy separately by document type and extracted field before reducing human review, keeping low-performing rare segments in human-review queues until they meet independent targets.",
      C: "Drop amended acreage addenda from the evaluation report so they no longer pull down the pilot score.",
      D: "Raise the global aggregate bar to 98% without breaking down accuracy by document class or field.",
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
      A: "Ask Claude to rate its own confidence on a stricter 1–100 integer scale without changing the cutoff.",
      B: "Apply a single uniform 0.95 raw confidence cutoff across every field regardless of empirical error rates.",
      C: "Remove confidence scores completely and route every third PDF sequentially to reviewers regardless of risk.",
      D: "Emit field-level confidence scores and calibrate separate review thresholds per field against a labeled validation set to focus reviewer capacity accurately.",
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
      A: "Route both low-confidence extractions and ambiguous or contradictory source documents to human review, prioritizing reviewer capacity over silent tie-breaking.",
      B: "Always pick the lowest numeric cap percentage automatically whenever two documents disagree.",
      C: "Instruct the model to average conflicting figures (4.25%) so downstream spreadsheet schemas receive a single float.",
      D: "Auto-approve whenever the primary master lease field score exceeds 0.90, ignoring conflicting addenda.",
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
      A: "Audit only documents the model already flagged as low-confidence, assuming high-confidence buckets remain permanently stable.",
      B: "Train a second unsupervised clustering model to guess layout drift without reviewing actual extracted values.",
      C: "Run continuous stratified random sampling of high-confidence automated extractions to measure real error rates and detect novel error patterns across document types.",
      D: "Run a single annual spot-check on the top 10 highest-volume invoice formats only.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
