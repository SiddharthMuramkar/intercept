import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-307",
    title: "--bare hook exclusion, is_error checks, and claude-code-action@v1",
    examTruth:
      "CCAR-F v1.2 Task 3.6 adds --max-turns, --max-budget-usd, --system-prompt vs --append-system-prompt, and REVIEW.md alongside -p/--print, --output-format json, --json-schema, and independent deduplicated PR reviews.",
    runtimeBehavior:
      "In live Claude Code docs: --bare skips auto-discovery AND ignores hooks passed via --settings or --plugin-dir, and ignores OAuth login (requires ANTHROPIC_API_KEY or apiKeyHelper). Always check .is_error in jq because API errors can keep subtype='success'. --max-budget-usd is a client-side estimate cap that can slightly overshoot. GitHub Actions uses anthropics/claude-code-action@v1 (replacing @beta's mode/direct_prompt); passing GITHUB_TOKEN blocks downstream CI workflows on Claude commits.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/headless",
    additionalSourceUrls: [
      "https://code.claude.com/docs/en/cli-reference",
      "https://code.claude.com/docs/en/github-actions",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.6"],
  },
];
