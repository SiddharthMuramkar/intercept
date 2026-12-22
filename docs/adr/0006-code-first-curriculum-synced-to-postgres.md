# Code-First TypeScript/MDX Curriculum with Server-Only Answer Keys Synced to Postgres

All **Topics**, **Lessons**, **Tests**, **Mock Exam** banks, misconception taxonomies, and declarative **Widget** configurations are authored code-first as Git-versioned TypeScript and MDX modules (`content/curriculum/...`), validated in CI with Zod schemas against the CCAR-F v1.2 blueprint, and synced idempotently into PostgreSQL (metadata plus `rag_chunks` embeddings) on deploy. Answer keys, grading rubrics, and distractor-to-misconception mappings live strictly in `import 'server-only'` modules that are never imported by client components or serialized into pre-submission **Test** or **Mock Exam** payloads.

## Considered Options

- **Database-authored CMS:** Allows edits without redeploying, rejected because it forfeits Git PR review, compile-time TypeScript/Zod safety for parameterized **Widget** configs and distractor codes, clean diffing against CCAR-F updates, and requires building and securing an admin authoring UI for v1.
- **Static-only bundle without Postgres sync:** Rejected because hybrid RAG retrieval, foreign-key integrity from **Learner Memory** and `test_attempts`, and server-authoritative **Mock Exam** grading require structured curriculum records and indexed chunks in Postgres.

## Consequences

- Curriculum updates ship through normal Git PRs with automated CI checks for blueprint coverage, pool disjointness, and client-bundle answer-key leakage.
- Client components receive only sanitized **Lesson**, **Widget**, and question-stem payloads; grading and rationale reveal happen exclusively on the server after submission.
- Deploy workflows run an idempotent curriculum-and-RAG sync step keyed by `content_hash` and `doc_version` so unchanged chunks are never re-embedded unnecessarily.
