import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-4-1-01",
    pool: "test",
    lessonId: "lesson-4-1",
    scenarioId: "S5",
    scenarioBrief:
      "A payments engineering team runs an automated Claude PR reviewer in CI on every pull request touching settlement services.",
    stem: "Developers complain that the reviewer posts excessive comments on harmless loop variables and minor naming choices despite a system prompt stating 'be conservative and only report high-confidence findings.' Which prompt change reduces false positives most reliably?",
    options: {
      A: "Replace vague conservatism with explicit report-vs-skip criteria naming exact defects to flag and skip.",
      B: "Repeat 'ONLY report truly critical bugs' in uppercase at both the top and bottom of the system prompt.",
      C: "Append a follow-up prompt asking Claude to rate confidence 1 to 10 and drop any finding scored below 8.",
      D: "Remove the CI reviewer from settlement repos completely and rely solely on manual weekly code audits.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-1-02",
    pool: "test",
    lessonId: "lesson-4-1",
    scenarioId: "S5",
    scenarioBrief:
      "An automated code-review bot evaluates four categories on TypeScript microservices: auth_bypass, race_conditions, resource_leaks, and doc_comment_style.",
    stem: "Metrics show auth_bypass and resource_leaks have near-90% acceptance, whereas doc_comment_style triggers a 72% dismissal rate—and developers have started muting all bot comments on PRs. What action best protects review effectiveness?",
    options: {
      A: "Soften the warning phrasing across all four categories to polite tips so developers feel less interrupted.",
      B: "Disable doc_comment_style temporarily while tuning rules offline; keep high-precision categories live.",
      C: "Double the instructions inside doc_comment_style asking the bot to think harder about JSDoc formatting.",
      D: "Merge all four categories into one generic 'code quality' check so dismissed comments lose visible labels.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-1-03",
    pool: "test",
    lessonId: "lesson-4-1",
    scenarioId: "S2",
    scenarioBrief:
      "A platform team classifies automated PR findings into Critical, Major, and Minor severity tiers that control whether a build blocks merge.",
    artifactExhibit: {
      title: "Current Severity Rubric",
      kind: "code",
      language: "markdown",
      filename: "severity-rubric.md",
      content: `- Critical: Very serious bugs that must be fixed right away.
- Major: Important issues developers should address soon.
- Minor: Small problems that are nice to improve.`,
    },
    stem: "Nearly identical missing null-guard bugs are labeled Critical on one PR and Minor on the next, undermining merge-gate consistency. How should the team stabilize severity classification?",
    options: {
      A: "Instruct Claude to round uncertain severities up to Critical whenever a diff touches over 50 lines.",
      B: "Remove severity tiers completely and label every emitted review finding as 'Review Recommended.'",
      C: "Anchor each tier with concrete definitions and short code examples of Critical, Major, and Minor.",
      D: "Ask Claude to inspect the PR author's title and team name to infer whether stricter severities apply.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-4-1-04",
    pool: "test",
    lessonId: "lesson-4-1",
    scenarioId: "S5",
    scenarioBrief:
      "A healthcare SaaS team reviews SQL migration PRs and needs doc-comment checks to catch dangerous misstatements without nagging engineers about grammar.",
    stem: "Which rule wording best aligns with explicit criteria prompting for checking function comments on migration helpers?",
    options: {
      A: "Ensure every comment is accurate, clear, well-written, and follows sound SQL engineering practices.",
      B: "Be extra strict on comments when reviewing database code, while staying conservative about minor typos.",
      C: "Flag any comment shorter than 10 words or missing punctuation so reviewers write fuller descriptions.",
      D: "Flag comments contradicting code behavior (e.g. 'read-only' before INSERT); skip tone and brevity.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
