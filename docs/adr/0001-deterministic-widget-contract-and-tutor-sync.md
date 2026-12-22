# Deterministic Widget Engine Contract and User-Turn-Suffix Tutor Sync

Intercept builds all 12 left-pane **Widget** engines as pure, deterministic TypeScript reducers validated by Zod discriminated unions, with the **Tutor** manipulating **Widgets** only through an allowlisted, visibly attributed, undoable command interface during **Lessons**. Live `WidgetStateSnapshot` payloads (~150–400 tokens) are injected strictly into the **user turn suffix** on message submit or explicit action — never into the static system prompt — to preserve LithosAI's implicit prefix prompt caching (`$0.30/1M` cached vs. `$6.00/1M` uncached) on `moonshotai/Kimi-K3.1-Pro-ultra` while keeping all **Tutor** actions strictly confined to the simulated **Widget**.

## Considered Options

- **CopilotKit + AG-UI runtime:** Standardized frontend tool/state sync protocol, rejected because its extra runtime layer and opinionated chat UI components fight Intercept's custom Obsidian split-pane shell, self-hosted VPS persistence, and direct LithosAI `reasoning_content` handling.
- **System-prompt Widget state injection:** Simpler to wire, rejected because mutating the system prompt on slider or step changes invalidates LithosAI prefix caching and multiplies input token costs by 20×.
- **Iframe / `eval()` sandboxes per Widget:** Rejected for security, accessibility, bundle bloat, and inability to serialize clean structured state snapshots or deterministic undo stacks.

## Consequences

- Every **Widget** engine must expose a pure `reduce()`, a Zod-validated `applyTutorCommand()` checked against active config IDs, a bounded `serializeForTutor()` (~150–400 tokens), and a `describeForA11y()` summary.
- Every **Tutor**-initiated mutation pushes to the **Widget**'s undo stack and surfaces an attributed toast with 1-click Undo; **Tutor** mutations are disabled in **Tests** (where the **Tutor** stays locked until submission) and **Mock Exams**.
- No LLM call is fired on keystrokes, slider drags, or Tap 1 of *"I don't understand"* (**Simpler View** swaps deterministically client-side at 0 ms / $0 token cost).
