import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-401",
    title: "XML delimiters remain recommended for separating criteria and inputs",
    examTruth:
      "CCAR-F v1.2 Task 4.1 emphasizes explicit report-vs-skip criteria, disabling noisy categories while tuning, and concrete code-anchored severity definitions to cut false positives.",
    runtimeBehavior:
      "Current Claude prompting guidance continues to recommend semantic XML tags (for example <report_criteria>, <skip_criteria>, and <severity_examples>) and concise 'right-altitude' rules refined against golden evaluation cases rather than piling on vague admonitions.",
    verifiedAt: "2026-12-21",
    sourceUrl:
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags",
    additionalSourceUrls: [
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.1"],
  },
];
