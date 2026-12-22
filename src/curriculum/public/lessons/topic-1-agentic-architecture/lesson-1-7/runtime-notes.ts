import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-23",
    title: "forkSession UUID remapping, cross-directory --resume, and SessionStore.listSubkeys",
    examTruth:
      "CCAR-F v1.2 Task 1.7 tests named --resume, fork_session branching from a shared baseline, targeted re-analysis after external file edits, and fresh summary-seeded sessions when prior tool outputs are stale.",
    runtimeBehavior:
      "In Agent SDK runtimes, forkSession: true remaps every sessionId and message UUID (never byte-copy JSONL transcripts!) and never clones or reverts files on disk—pair with enableFileCheckpointing or git. From Claude Code v2.1.223+, --resume searches across directories on the same host. For serverless SessionStore, implement listSubkeys to restore subagent transcripts too.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/sessions",
    additionalSourceUrls: ["https://code.claude.com/docs/en/agent-sdk/session-storage"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.7"],
  },
  {
    id: "RN-24",
    title: "settingSources: [] does not isolate managed policy or global config",
    examTruth:
      "CCAR-F v1.2 focuses on session continuation vs fresh summary seeding rather than SDK settingSources internals.",
    runtimeBehavior:
      "Even when passing settingSources: [] to isolate a fresh session, Claude Code still reads managed policy settings, ~/.claude.json global config, and auto-memory (~/.claude/projects/<project>/memory/) unless explicitly disabled via autoMemoryEnabled: false or CLAUDE_CODE_DISABLE_AUTO_MEMORY=1.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/agent-sdk/claude-code-features",
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.7"],
  },
];
