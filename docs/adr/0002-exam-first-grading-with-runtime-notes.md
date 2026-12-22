# Exam-First Grading with Dated Runtime Notes

Because the official CCAR-F Exam Guide v1.2 retains core wording authored before late-2026 Claude API and Claude Code changes (such as the `Task` subagent tool renamed to `Agent`, forced `tool_choice` modes returning HTTP 400 on Claude 5.x/5.5 models, manual extended thinking rejected on Claude 4.7+, merged `.claude/commands/` and `.claude/skills/`, and stateless MCP `2026-07-28`), Intercept grades all **Tests**, **Scenario Drills**, and **Mock Exams** strictly against CCAR-F v1.2 exam truth (and excludes §17 out-of-scope topics from graded items), while surfacing dated, primary-source-cited **Runtime Notes** inside **Lessons** and **Widgets** to show current production behavior. This ensures **Learners** pass the live Pearson VUE exam without being tripped by version drift and without shipping broken production code.

## Considered Options

- **Pure exam canon only**: Avoids cognitive friction during exam prep, but leaves **Learners** with outdated API contracts that trigger HTTP 400 errors in production or contradict live Anthropic docs they check during study.
- **Production-first grading**: Teaches current runtime APIs as primary truth with exam footnotes, but risks penalizing **Learners** on literal CCAR-F v1.2 exam stems and answer keys.

## Consequences

- Future contributors must **not** "fix" graded **Test**, **Scenario Drill**, or **Mock Exam** items to replace CCAR-F v1.2 contracts with newer runtime APIs unless Anthropic publishes a new CCAR-F exam blueprint version.
- Every **Runtime Note** must carry an explicit verification date and primary-source citation URL, remain visually distinct from core exam instruction, and never be tested in graded items.
