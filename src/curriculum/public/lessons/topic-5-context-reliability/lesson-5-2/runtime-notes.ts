import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-503",
    title: "Structured stop_reason refusal handling alongside escalation gates",
    examTruth:
      "CCAR-F v1.2 Task 5.2 tests application-level escalation triggers: immediate escalation on explicit human request, policy gaps/exceptions, stalled progress, asking for extra identifiers on duplicate matches, and rejecting sentiment or raw self-reported confidence proxies.",
    runtimeBehavior:
      "On live Messages API models, safety refusals arrive as HTTP 200 with stop_reason === 'refusal' and structured stop_details rather than an HTTP 4xx error. Route 'refusal' fail-closed to human review or fallback logic by inspecting stop_reason directly rather than scanning assistant text.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.2"],
  },
];
