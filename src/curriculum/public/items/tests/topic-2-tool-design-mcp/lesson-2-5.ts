import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-2-5-01",
    pool: "test",
    lessonId: "lesson-2-5",
    scenarioId: "S2",
    scenarioBrief:
      "A Claude Code task must first list every React component test file matching **/*.test.tsx and then locate every file containing the error string 'ERR_SETTLEMENT_HOLD'.",
    stem: "Which built-in tool pairing matches those two search needs directly?",
    options: {
      A: "Use Grep for matching **/*.test.tsx filenames and use Read sequentially across every directory for the error string.",
      B: "Use Edit to probe for matching test paths and use Write to dump matching error-string references into a temp report.",
      C: "Use Glob for matching **/*.test.tsx file paths and use Grep to search file contents for 'ERR_SETTLEMENT_HOLD'.",
      D: "Use Read on every source file upfront so both filenames and error strings appear in context during a single turn.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-5-02",
    pool: "test",
    lessonId: "lesson-2-5",
    scenarioId: "S2",
    scenarioBrief:
      "Claude Code tries to patch a repeated helper statement using Edit, which fails because the target anchor snippet matches three identical lines in the same TypeScript module.",
    artifactExhibit: {
      title: "Edit Failure Message",
      kind: "log",
      filename: "tool-error.log",
      content: `Edit failed: old_string matches 3 locations in src/billing/format.ts.
Provide a unique anchor string or rewrite the file.`,
    },
    stem: "What is the most reliable fallback action once Edit fails on non-unique anchor text?",
    options: {
      A: "Retry the exact same Edit call up to five times expecting the file matcher to pick the first matching line eventually.",
      B: "Call Read to load the full file contents and then use Write to apply the updated file reliably without anchor collisions.",
      C: "Delete the module with Bash rm and regenerate the entire billing directory from memory on the following turn.",
      D: "Ignore the failed Edit call and continue running the test suite assuming the intended update was applied silently.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-5-03",
    pool: "test",
    lessonId: "lesson-2-5",
    scenarioId: "S2",
    scenarioBrief:
      "An engineer asks Claude Code to understand how a 400-file repository authenticates incoming webhooks starting only from a known error message.",
    stem: "Which incremental exploration sequence preserves context budget and finds the exact auth flow fastest?",
    options: {
      A: "Start with Grep to locate entry points matching the error message, then call Read selectively to follow imports and trace.",
      B: "Call Read in parallel across all 400 source files upfront so no helper file can ever be overlooked during debugging.",
      C: "Run Write to copy the entire src directory into one combined text bundle and inspect it inside a single prompt turn.",
      D: "Run Glob with an empty wildcard pattern and ask the model to guess which filenames handle webhook authentication logic.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-2-5-04",
    pool: "test",
    lessonId: "lesson-2-5",
    scenarioId: "S5",
    scenarioBrief:
      "Before deprecating a legacy barrel wrapper module (src/payments/index.ts), a team wants Claude Code to find every caller across the codebase that imports any re-exported symbol from it.",
    stem: "Which tracing strategy reliably identifies every usage across the repository?",
    options: {
      A: "Search only for the word 'payments' using Glob and assume files without that substring never import the wrapper module.",
      B: "Delete src/payments/index.ts immediately and inspect which production alerts fire after deploying to staging.",
      C: "Call Grep solely on the filename 'index.ts' because callers always spell out barrel filenames explicitly inside imports.",
      D: "First inspect the wrapper module to list every exported name, then run Grep for each exported symbol across the repo.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
