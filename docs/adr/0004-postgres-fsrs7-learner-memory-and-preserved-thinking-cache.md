# 4-Layer Postgres FSRS-7 Learner Memory & Preserved-Thinking Prefix-Cache Layout

Intercept stores cross-session **Learner Memory** in a purpose-built 4-layer PostgreSQL schema paired with deterministic `ts-fsrs@6.0.1` (`FSRS-7`) scheduling rather than an external agent-memory framework, and structures **Tutor** prompts with an immutable session-start prefix plus server-only, TTL-pruned Preserved Thinking (`reasoning_content`). Because LithosAI serves `moonshotai/Kimi-K3.1-Pro-ultra` (`reasoning_effort: "max"`) with a 95% prefix-cache discount (`$0.30/1M` cached vs `$6.00/1M` uncached) and requires replaying full assistant `reasoning_content` across turns, mutating memory mid-session or dropping reasoning breaks cache hits and model quality.

## Considered Options

- **Agent memory frameworks (Mem0, Zep/Graphiti, Letta)**: Mem0's April 2026 ADD-only extraction lacks numeric mastery decay and misconception state machines; Zep CE is discontinued and Graphiti adds Neo4j/FalkorDB RAM overhead; Letta's V1 Docker API server is retired.
- **Cheaper background extraction model (e.g., `DeepSeek-V4.1-Flash`)**: Rejected to maintain single-model consistency and full reasoning fidelity; instead, cost is controlled by running `moonshotai/Kimi-K3.1-Pro-ultra` (`reasoning_effort: "max"`) asynchronously only at **Tutor Session** boundaries while **Test**/**Mock Exam** updates remain 100% deterministic (zero LLM calls).
- **Exposing raw `reasoning_content` in the UI or retaining it indefinitely**: Rejected to preserve the calm, uncluttered Pi Field Guide UX and bound database/context growth.

## Consequences

- **Tutor** requests use a thin `openai@7.80.0` `chat.completions.create({ stream: true })` wrapper (never `.stream()`, which corrupts `reasoning_content`) with byte-stable prefix ordering (static system prompt → fixed `tools[]` → Lesson canon → frozen session-start **Learner Memory** snapshot) and dynamic RAG chunks + **Widget** state appended at the latest **Learner** turn tail.
- Raw `reasoning_content` is never displayed in the UI; it is persisted server-side only for Preserved Thinking replay and nulled out in Postgres on **Tutor Session** close, auto-compaction (120K context tokens or 20 **Learner** turns), or 24 hours of inactivity.
- Assessment-observed misconceptions (`assessment`) and session-extracted inferred misconceptions (`tutor_chat`) remain explicitly distinguished; chat never auto-clears active flags, and **Learner** dismissals (`dismissed_by_learner`) are preserved in the audit trail.
