import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-201",
    title: "input_examples token cost, regex validation, and concise return formats",
    examTruth:
      "CCAR-F v1.2 Task 2.1 treats clear tool descriptions, input formats, edge cases, and boundary explanations as the primary routing mechanism, and recommends renaming/splitting overlapping tools and auditing system-prompt keywords.",
    runtimeBehavior:
      "In the Messages API, adding input_examples improves complex parameter accuracy (~100 tokens flat, ~200 nested), though the API may skip validating examples against regex patterns—validate examples yourself. Exposing response_format ('concise' | 'detailed') cuts returned context size dramatically (e.g., 72 vs 206 tokens in Anthropic's tool-design guide).",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    additionalSourceUrls: ["https://www.anthropic.com/engineering/writing-tools-for-agents"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.1"],
  },
];
