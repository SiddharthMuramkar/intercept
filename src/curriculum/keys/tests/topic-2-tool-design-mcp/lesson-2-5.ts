import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-2-5-01",
    correctOption: "C",
    winningRationale:
      "Glob matches file path and extension patterns like **/*.test.tsx directly, whereas Grep searches file contents for text patterns like 'ERR_SETTLEMENT_HOLD'.",
    distractorRationales: {
      A: "Incorrect (DA-4): Grep searches file contents rather than path globs, and reading every directory wastes context.",
      B: "Incorrect (DA-6): Edit and Write modify files rather than performing read-only discovery queries.",
      C: "Correct: Glob resolves file-path patterns and Grep finds matching content lines without reading unrelated files.",
      D: "Incorrect (DA-2): Reading every file upfront floods the context window unnecessarily when Glob and Grep filter cleanly.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-BUILTIN-01",
      B: "MIS-BUILTIN-01",
      D: "MIS-MCP-03",
    },
    primaryConceptId: "d2.builtins.grep_vs_glob_discovery",
    secondaryConceptIds: ["d2.builtins.incremental_codebase_tracing"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-5-02",
    correctOption: "B",
    winningRationale:
      "When Edit cannot match unique anchor text, falling back to Read followed by Write replaces the file deterministically without getting stuck retrying a failing anchor.",
    distractorRationales: {
      A: "Incorrect (DA-2): Deterministic anchor matching will keep rejecting the exact same non-unique snippet on every retry.",
      B: "Correct: Loading full contents via Read and saving via Write bypasses anchor ambiguity cleanly and reliably.",
      C: "Incorrect (DA-7): Deleting the module risks losing code outside the edited lines and breaks unrelated callers.",
      D: "Incorrect (DA-1): Proceeding after a failed Edit tests stale code and masks the unresolved modification.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-BUILTIN-01",
      C: "MIS-BUILTIN-01",
      D: "MIS-BUILTIN-01",
    },
    primaryConceptId: "d2.builtins.edit_anchor_and_write_fallback",
    secondaryConceptIds: ["d2.builtins.grep_vs_glob_discovery"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-5-03",
    correctOption: "A",
    winningRationale:
      "Incremental exploration starts with Grep to jump directly to the error string entry point and uses Read selectively to follow imports and trace only relevant modules.",
    distractorRationales: {
      A: "Correct: Grep-to-Read exploration keeps context focused while systematically tracing the exact webhook auth flow.",
      B: "Incorrect (DA-2): Loading all 400 files upfront swamps context attention and slows down debugging severely.",
      C: "Incorrect (DA-6): Bundling the entire source tree into one file still floods context and leaves clutter in the repo.",
      D: "Incorrect (DA-1): Guessing from filenames alone misses handlers hidden in non-obvious modules or helper files.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      B: "MIS-MCP-03",
      C: "MIS-MCP-03",
      D: "MIS-BUILTIN-01",
    },
    primaryConceptId: "d2.builtins.incremental_codebase_tracing",
    secondaryConceptIds: ["d2.builtins.grep_vs_glob_discovery"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-2-5-04",
    correctOption: "D",
    winningRationale:
      "To trace usages through wrapper or barrel modules accurately, first enumerate every exported symbol name inside the wrapper and then Grep each exported name across callers.",
    distractorRationales: {
      A: "Incorrect (DA-4): Glob matches file paths, not imports, so callers without 'payments' in their filename are missed.",
      B: "Incorrect (DA-7): Breaking staging proactively replaces static caller discovery with avoidable runtime outages.",
      C: "Incorrect (DA-5): TypeScript/JS callers typically omit 'index.ts' in import paths, missing nearly every consumer.",
      D: "Correct: Listing exported names first and running Grep for each symbol catches callers even through indirect re-exports.",
    },
    distractorArchetype: "DA-5",
    distractorMisconceptions: {
      A: "MIS-BUILTIN-01",
      B: "MIS-BUILTIN-01",
      C: "MIS-BUILTIN-01",
    },
    primaryConceptId: "d2.builtins.incremental_codebase_tracing",
    secondaryConceptIds: ["d2.builtins.grep_vs_glob_discovery"],
    taskStatementId: "2.5",
    examDomain: "D2",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
