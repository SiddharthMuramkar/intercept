import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-407",
    title: "Adaptive vs manual extended thinking in independent reviewer passes",
    examTruth:
      "CCAR-F v1.2 Task 4.6 establishes that same-session self-review anchors Claude to its prior reasoning—even with extra thinking enabled—so you should launch a fresh independent reviewer instance plus per-file/cross-file and verification passes.",
    runtimeBehavior:
      "On Claude 4.7+ and 5.x/5.5 models, manual extended thinking (thinking: { type: 'enabled', budget_tokens }) returns HTTP 400. Configure independent reviewer instances with adaptive thinking (thinking: { type: 'adaptive' }) and output_config.effort ('medium' / 'high' / 'xhigh'), keeping a max iteration cap on evaluator-optimizer loops so reviews never oscillate indefinitely.",
    verifiedAt: "2026-12-21",
    sourceUrl:
      "https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/build-with-claude/effort",
      "https://www.anthropic.com/engineering/building-effective-agents",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.6"],
  },
];
