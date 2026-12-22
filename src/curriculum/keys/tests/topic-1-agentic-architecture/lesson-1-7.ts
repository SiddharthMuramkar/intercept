import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-1-7-01",
    correctOption: "C",
    winningRationale:
      "Named resumption via claude --resume <name-or-id> picks up the existing transcript directly across work blocks, retaining verified analysis without re-reading unchanged packages or polluting CLAUDE.md.",
    distractorRationales: {
      A: "Incorrect (DA-4): Neither --reload-last-cache nor .claude/cache.bin exists for session resumption.",
      B: "Incorrect (DA-7): Dumping transient terminal scrollback into CLAUDE.md permanently bloats every future session's project instructions.",
      C: "Correct: --resume restores the named session cleanly for multi-part work on unchanged code.",
      D: "Incorrect (DA-7): Starting empty discards 40 minutes of valid analysis when nothing invalidated the prior reads.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      B: "MIS-SESS-01",
      D: "MIS-SESS-01",
    },
    primaryConceptId: "d1.sessions.named_session_resumption",
    secondaryConceptIds: ["d1.sessions.fork_session_branching"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/sessions",
      "https://code.claude.com/docs/en/agent-sdk/session-storage",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-7-02",
    correctOption: "D",
    winningRationale:
      "fork_session creates an independent conversation branch from the baseline transcript without modifying or reverting the filesystem. Assuming it rolls back disk edits silently leaves edits from branch A active while running branch B.",
    distractorRationales: {
      A: "Incorrect (DA-4): This statement is true—fork_session isolates conversation history so the baseline transcript remains untouched.",
      B: "Incorrect (DA-4): This statement is true—branching from the shared baseline avoids repeating read-only discovery.",
      C: "Incorrect (DA-4): This statement is true—multiple divergent branches can fork from one baseline session.",
      D: "Correct (this statement is false): fork_session branches conversation state only and never clones or reverts files on disk; pair with git or file checkpointing.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-SESS-02",
      B: "MIS-SESS-02",
      C: "MIS-SESS-02",
    },
    primaryConceptId: "d1.sessions.fork_session_branching",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: ["https://code.claude.com/docs/en/agent-sdk/sessions"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-7-03",
    correctOption: "A",
    winningRationale:
      "When only two files changed out of forty-two, resuming the existing session and explicitly naming those modified files lets Claude re-read just the changed surface while preserving valid context for the other forty untouched files.",
    distractorRationales: {
      A: "Correct: Explicitly identifying the two changed files triggers targeted re-analysis without discarding forty files of valid context.",
      B: "Incorrect (DA-1): Failing to flag external modifications leaves Claude reasoning from stale tool outputs for tax.ts.",
      C: "Incorrect (DA-3): Self-reported familiarity scores do not detect which lines changed on disk.",
      D: "Incorrect (DA-6): Deferring detection until CI fails wastes review cycles and risks propagating stale edits.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-SESS-01",
      C: "MIS-SESS-01",
      D: "MIS-SESS-01",
    },
    primaryConceptId: "d1.sessions.modified_file_targeted_reanalysis",
    secondaryConceptIds: ["d1.sessions.named_session_resumption"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: ["https://code.claude.com/docs/en/agent-sdk/sessions"],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-1-7-04",
    correctOption: "B",
    winningRationale:
      "After sweeping refactors invalidate almost every prior file-read tool output, dragging the stale transcript forward misleads the model and burns context budget. Seeding a fresh session with a compact structured summary preserves decisions cleanly.",
    distractorRationales: {
      A: "Incorrect (DA-1): A vague warning cannot stop dozens of outdated tool_result blocks in context from anchoring edits on deleted paths.",
      B: "Correct: Fresh sessions initialized from a structured summary carry forward verified decisions while dropping stale tool outputs.",
      C: "Incorrect (DA-7): Appending 200k tokens of new reads atop stale reads compounds contradiction and attention dilution.",
      D: "Incorrect (DA-4): fork_session copies conversation history as-is; it never purges stale tool outputs or alters disk state.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-SESS-01",
      C: "MIS-SESS-01",
      D: "MIS-SESS-02",
    },
    primaryConceptId: "d1.sessions.stale_state_fresh_summary",
    secondaryConceptIds: ["d1.sessions.modified_file_targeted_reanalysis"],
    taskStatementId: "1.7",
    examDomain: "D1",
    sourceRefs: [
      "https://code.claude.com/docs/en/agent-sdk/sessions",
      "https://code.claude.com/docs/en/agent-sdk/session-storage",
    ],
    verifiedAt: "2026-12-21",
  },
];
