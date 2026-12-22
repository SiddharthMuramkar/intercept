import type { AssessmentItemPublic } from "@/curriculum/schema";

export const publicItems: readonly AssessmentItemPublic[] = [
  {
    itemId: "item-test-3-3-01",
    pool: "test",
    lessonId: "lesson-3-3",
    scenarioId: "S2",
    scenarioBrief:
      "An EDI-invoice monorepo places SQL migration files inside `packages/<name>/migrations/*.sql` across 14 separate packages. Developers want migration transaction rules loaded only when editing those SQL files.",
    stem: "Which rule file configuration targets all 14 scattered migration directories without bloating root context on unrelated edits?",
    options: {
      A: 'Create `.claude/rules/sql-migrations.md` with YAML frontmatter `paths: ["packages/*/migrations/**/*.sql"]` so it loads conditionally.',
      B: "Duplicate the identical 40-line migration checklist into root `./CLAUDE.md` so every session sees it before opening any package.",
      C: "Copy the rules into 14 separate `packages/<name>/CLAUDE.md` files and rely on manual developer updates whenever a rule changes.",
      D: "Place the file inside `.claude/rules/sql-migrations.md` without frontmatter so Claude infers the SQL scope from the Markdown title.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-3-02",
    pool: "test",
    lessonId: "lesson-3-3",
    scenarioId: "S2",
    scenarioBrief:
      "A team added `.claude/rules/graphql.md` intending it to load only for `.graphql` files, yet `/context all` shows the rule loaded immediately at session launch even before any GraphQL file is touched.",
    artifactExhibit: {
      title: "Rule Frontmatter Excerpt",
      kind: "yaml",
      language: "yaml",
      filename: ".claude/rules/graphql.md",
      content: '---\npaths:\n  - "**/*.graphql\nscope: graphql-only\n---\n# GraphQL Schema Rules',
    },
    stem: "Why is `.claude/rules/graphql.md` loading unconditionally at startup?",
    options: {
      A: "Claude Code always preloads every rule under `.claude/rules/` at launch and ignores `paths:` arrays inside project-level directories.",
      B: "Adding the `scope:` key promotes a conditional rule to global priority so it bypasses matching and runs immediately at startup.",
      C: "The unclosed quote breaks YAML parsing, causing Claude Code to discard the frontmatter and load the rule unconditionally at launch.",
      D: "Glob patterns starting with `**/` only activate inside `~/.claude/rules/` and default to always-on behavior in project repositories.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-3-03",
    pool: "test",
    lessonId: "lesson-3-3",
    scenarioId: "S2",
    scenarioBrief:
      'After authoring `.claude/rules/specs.md` with `paths: ["**/*.spec.tsx"]`, an engineer watches Claude refactor 12 colocated component specs using one `sed -i` bash command and notices the accessibility rules never loaded.',
    stem: "Why were the path-scoped accessibility rules skipped during that refactor?",
    options: {
      A: "Colocated `.spec.tsx` files cannot match `paths:` globs because conditional rules only work on directories ending in `tests/`.",
      B: "Path-scoped rules trigger on built-in Read, Write, or Edit (and single-file reads), not bulk shell mutations such as `sed -i`.",
      C: "Path-scoped rules require running `claude --reload-rules` manually whenever more than ten files match the same glob expression.",
      D: "Claude skips `.claude/rules/*.md` files whenever a single command modifies more than five files to protect token window budgets.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
  {
    itemId: "item-test-3-3-04",
    pool: "test",
    lessonId: "lesson-3-3",
    scenarioId: "S2",
    scenarioBrief:
      'Halfway through a long multi-service session on a webhook router, Claude hits `/compact`. Earlier in the session it had edited a billing API route that triggered `.claude/rules/billing-api.md` (`paths: ["src/billing/**/*.ts"]`).',
    stem: "What happens to `.claude/rules/billing-api.md` immediately after `/compact` completes?",
    options: {
      A: "It reloads fresh from disk identically to root `./CLAUDE.md` so every path-scoped constraint stays verbatim after compaction.",
      B: "It is permanently disabled for the rest of the session until the engineer opens a brand-new conversation or restarts the CLI.",
      C: "It automatically migrates into auto-memory `MEMORY.md` so future compactions keep the full YAML rule file verbatim on startup.",
      D: "It is not auto-reloaded by `/compact`; only root CLAUDE.md and unscoped rules reload until a matching file is touched again.",
    },
    status: "verified",
    contentVersion: 1,
    blueprintVersion: "1.2",
  },
];
