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
      A: "Replace the vague conservatism instruction with explicit categorical report-vs-skip criteria inside structured sections stating exact defect classes to flag and harmless patterns to ignore.",
      B: "Repeat the instruction 'ONLY report truly critical bugs' in uppercase at both the top and bottom of the system prompt.",
      C: "Append a follow-up request asking Claude to rate its own confidence from 1 to 10 and drop findings below 8.",
      D: "Remove the CI reviewer from settlement repositories entirely and rely solely on manual weekly code audits.",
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
      A: "Lower the bot's warning phrasing for all four categories to polite suggestions so developers feel less interrupted.",
      B: "Temporarily disable the doc_comment_style category while tuning its explicit report-vs-skip rules offline, keeping the high-precision categories active.",
      C: "Double the prompt instructions inside doc_comment_style asking the bot to think harder before commenting on JSDoc formatting.",
      D: "Merge all four categories into one generic 'code quality' check so dismissed comments are no longer visibly labeled.",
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
      A: "Instruct Claude to round uncertain severities up to Critical whenever a diff touches more than 50 lines.",
      B: "Remove severity tiers completely and label every finding as 'Review Recommended.'",
      C: "Anchor each severity tier with concrete definitions and short code-level examples illustrating exact patterns that qualify as Critical, Major, or Minor.",
      D: "Ask Claude to inspect the PR author's title and team name to guess whether stricter severities apply.",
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
      A: "Ensure every comment is accurate, clear, well-written, and follows best engineering practices.",
      B: "Be extra strict on comments when reviewing database code, but stay conservative about flagging typos.",
      C: "Flag any comment shorter than 10 words or missing punctuation so reviewers add fuller descriptions.",
      D: "Flag a comment only when its claimed behavior directly contradicts executable code (for example claiming 'read-only' on a function that executes INSERT or UPDATE); skip tone, phrasing, and brevity issues.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
