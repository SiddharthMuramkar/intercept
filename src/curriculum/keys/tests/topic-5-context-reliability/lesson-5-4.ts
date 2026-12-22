import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-5-4-01",
    correctOption: "D",
    winningRationale:
      "Referencing 'typical patterns' instead of actual classes read earlier is the classic symptom of extended-session context degradation. Isolating noisy exploration in subagents keeps the main coordinator lean, and /compact trims verbose discovery output once context fills.",
    distractorRationales: {
      A: "Incorrect (DA-7): Continuing noisy searches inside one bloated session compounds attention dilution regardless of prompt repetition.",
      B: "Incorrect (DA-7): Summarizing 900 files from degraded memory amplifies hallucinated 'typical patterns' instead of verifying actual symbols.",
      C: "Incorrect (DA-7): Dumping all 900 source files into one prompt maximizes context rot and lost-in-the-middle omissions.",
      D: "Correct: Subagent isolation keeps raw search noise out of the main thread, and /compact reduces accumulated discovery history.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      B: "MIS-EXPLORE-01",
      C: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.context_degradation_mitigation",
    secondaryConceptIds: ["d5.exploration.scratchpad_and_phase_summaries"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://code.claude.com/docs/en/memory",
      "https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-4-02",
    correctOption: "A",
    winningRationale:
      "Persistent scratchpad files store exact verified findings—file paths, line numbers, struct offsets, invariants—outside ephemeral context boundaries so later phases reload authoritative facts instead of relying on degraded session prose.",
    distractorRationales: {
      A: "Correct: Recording verified codebase discoveries in scratchpad files directly counteracts context degradation across turns.",
      B: "Incorrect (DA-7): Exact byte offsets fade across long conversational history and compaction unless persisted externally.",
      C: "Incorrect (DA-2): Re-scanning the whole repo before every edit wastes massive tokens and still fills context repeatedly.",
      D: "Incorrect (DA-6): Aborting exploration arbitrarily after 10 tool calls prevents completing real multi-module audits.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      B: "MIS-EXPLORE-01",
      C: "MIS-EXPLORE-01",
      D: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.scratchpad_and_phase_summaries",
    secondaryConceptIds: ["d5.exploration.context_degradation_mitigation"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-4-03",
    correctOption: "B",
    winningRationale:
      "Summarizing key findings at the end of Phase 1 and injecting that concise brief into Phase 2 subagents' initial context avoids both redundant rediscovery and raw-transcript context bloat.",
    distractorRationales: {
      A: "Incorrect (DA-7): Copying every raw Phase 1 transcript verbatim floods every Phase 2 subagent with stale intermediate noise.",
      B: "Correct: Concise phase summaries preserve high-signal discoveries across phase boundaries while keeping child contexts lean.",
      C: "Incorrect (DA-4): `--inherit-all-subagents` is a fabricated CLI flag that does not exist.",
      D: "Incorrect (DA-5): Leaving Phase 2 subagents blind to Phase 1 findings forces duplicated work and risks inconsistent assumptions.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      C: "MIS-EXPLORE-01",
      D: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.scratchpad_and_phase_summaries",
    secondaryConceptIds: ["d5.exploration.crash_recovery_manifests"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents",
    ],
    verifiedAt: "2026-12-22",
  },
  {
    itemId: "item-test-5-4-04",
    correctOption: "C",
    winningRationale:
      "Structured crash-recovery manifests exported by each agent to a known disk location allow coordinators to resume exactly where interrupted—injecting verified completed state and artifact pointers into remaining agents.",
    distractorRationales: {
      A: "Incorrect (DA-6): Restarting all seven agents throws away four completed audit passes and wastes time and budget.",
      B: "Incorrect (DA-5): Process memory vanishes on restart; stderr logs alone lack structured findings and artifact pointers.",
      C: "Correct: Exporting structured agent state manifests lets coordinators resume cleanly with grounded artifact references.",
      D: "Incorrect (DA-6): Suppressing the crash and claiming completion leaves three required workflow stages unexecuted.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-EXPLORE-01",
      B: "MIS-EXPLORE-01",
      D: "MIS-EXPLORE-01",
    },
    primaryConceptId: "d5.exploration.crash_recovery_manifests",
    secondaryConceptIds: ["d5.exploration.context_degradation_mitigation"],
    taskStatementId: "5.4",
    examDomain: "D5",
    sourceRefs: [
      "https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents",
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-22",
  },
];
