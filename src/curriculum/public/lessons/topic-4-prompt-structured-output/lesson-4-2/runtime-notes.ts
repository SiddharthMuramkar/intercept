import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-402",
    title: "Adaptive vs manual extended thinking and assistant prefill changes",
    examTruth:
      "CCAR-F v1.2 Task 4.2 focuses on 2–4 targeted few-shot examples demonstrating ambiguous-case reasoning, consistent output format, and varied document layouts inside <example> blocks.",
    runtimeBehavior:
      "On Claude 4.7+ and 5.x/5.5 models, manual extended thinking (thinking: { type: 'enabled', budget_tokens }) returns HTTP 400—use adaptive thinking (thinking: { type: 'adaptive' }) with output_config.effort ('low' | 'medium' | 'high' | 'xhigh' | 'max') instead. Trailing assistant message prefills also return HTTP 400 on Claude 4.6+; enforce format via <example> blocks and output_config.format rather than prefilling.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/extended-thinking/migration",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
      "https://platform.claude.com/docs/en/models/sonnet-5-5/migration-guide",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.2"],
  },
];
