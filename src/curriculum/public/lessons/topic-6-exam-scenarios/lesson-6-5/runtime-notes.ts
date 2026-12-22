import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-606",
    title: "Headless -p, --bare hook exclusion, is_error vs subtype, and REVIEW.md (v1.2)",
    examTruth:
      "CCAR-F v1.2 Task 3.6 and Scenario 5 explicitly test -p/--print, --output-format json --json-schema, --max-turns, --max-budget-usd, --system-prompt vs --append-system-prompt, REVIEW.md, independent PR review deduplication, and sync vs Message Batches scheduling.",
    runtimeBehavior:
      "On live Claude Code CI runs, --bare skips auto-discovery AND ignores --settings / --plugin-dir hooks. Always inspect .is_error in jq before parsing .structured_output because API errors can still carry subtype: 'success'. In GitHub Actions (anthropics/claude-code-action@v1), overriding GITHUB_TOKEN suppresses downstream CI checks on App-authored commits.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/headless",
    additionalSourceUrls: [
      "https://code.claude.com/docs/en/github-actions",
      "https://code.claude.com/docs/en/cli-reference",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.6"],
  },
];
