import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-306",
    title: "Stop hook loop cap, PermissionRequest exit 2, and suppressOutput no-op",
    examTruth:
      "CCAR-F v1.2 Task 3.5 covers concrete I/O examples, test-driven iteration, the interview pattern, and batched vs sequential feedback—optionally verified by deterministic Claude Code hooks.",
    runtimeBehavior:
      "In current Claude Code hooks: Stop hooks used for TDD verification loops should inspect stop_hook_active (built-in cap: 8 consecutive continuations) and read last_assistant_message rather than lagging transcript_path. PermissionRequest ignores exit code 2 (use JSON decision.behavior), suppressOutput is documented as having no effect, and PreToolUse adds 'defer' for headless pause-and-resume.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/hooks",
    additionalSourceUrls: ["https://code.claude.com/docs/en/hooks-guide"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.5"],
  },
];
