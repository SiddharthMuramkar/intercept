import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-506",
    title: "Separating capability vs. regression evals when monitoring drift",
    examTruth:
      "CCAR-F v1.2 Task 5.5 tests segmented accuracy validation by document type and field, labeled-set confidence threshold calibration, routing low-confidence or conflicting extractions to human review, and stratified random sampling on high-confidence automated outputs.",
    runtimeBehavior:
      "Anthropic's eval playbook complements Task 5.5 by pairing deterministic code-based checks with calibrated human/model-based graders and tracking regression evals separately from ongoing stratified production audits.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    additionalSourceUrls: ["https://platform.claude.com/docs/en/test-and-evaluate/develop-tests"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.5"],
  },
];
