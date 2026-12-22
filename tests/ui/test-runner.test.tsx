// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TestRunner } from "@/features/test/components/test-runner";
import type { InProgressAttemptView, SubmittedAttemptView } from "@/lib/assessment/views";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const options = (prefix: string) => ({
  A: `${prefix} option alpha`,
  B: `${prefix} option bravo`,
  C: `${prefix} option charlie`,
  D: `${prefix} option delta`,
});

const started: InProgressAttemptView = {
  status: "in_progress",
  attemptId: "11111111-1111-4111-8111-111111111111",
  lessonId: "lesson-1-1",
  startedAt: "2026-06-01T10:00:00.000Z",
  flaggedItemIds: [],
  items: [
    {
      itemId: "item-test-x-01",
      position: 1,
      scenarioBrief: "Synthetic brief: a freight desk runs a loop agent.",
      artifactExhibit: {
        title: "Loop exit",
        kind: "code",
        language: "typescript",
        filename: "loop.ts",
        content: "if (done) { return; }",
      },
      stem: "Synthetic stem one: what should change?",
      options: options("first"),
    },
    {
      itemId: "item-test-x-02",
      position: 2,
      scenarioBrief: "Synthetic brief two.",
      artifactExhibit: null,
      stem: "Synthetic stem two: which is best?",
      options: options("second"),
    },
  ],
};

const debrief: SubmittedAttemptView = {
  status: "submitted",
  attemptId: started.attemptId,
  lessonId: "lesson-1-1",
  startedAt: started.startedAt,
  submittedAt: "2026-06-01T10:10:00.000Z",
  correctCount: 1,
  itemCount: 2,
  lessonHref: "/learn/lesson-1-1?from=test#lesson-widget",
  memory: {
    concepts: [
      {
        conceptId: "d1.loop.stop_reason_control",
        bandBefore: "unseen",
        bandAfter: "developing",
        reviews: [{ itemId: "item-test-x-01", role: "primary", rating: 3, fastOnly: false }],
      },
    ],
    misconceptions: [],
  },
  items: started.items.map((item, index) => ({
    ...item,
    chosen: "A",
    correct: index === 0 ? "A" : "C",
    isCorrect: index === 0,
    flagged: index === 1,
    optionRationales: {
      A: `Rationale for A on ${item.itemId}`,
      B: `Rationale for B on ${item.itemId}`,
      C: `Rationale for C on ${item.itemId}`,
      D: `Rationale for D on ${item.itemId}`,
    },
    correctRationale: "Why the correct option wins",
    misconception:
      index === 1
        ? {
            code: "MIS-LOOP-01",
            title: "Prose-based loop exit",
            remediationHint: "Use stop_reason.",
          }
        : null,
  })),
};

function stubFetch(responses: unknown[]) {
  const fetchMock = vi.fn(async () => {
    const next = responses.shift();
    return new Response(JSON.stringify(next), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("TestRunner", () => {
  it("locks the Tutor, shows a read-only Exam Scenario beside single-select A–D, flags, and submits", async () => {
    const fetchMock = stubFetch([
      started,
      {
        attemptId: started.attemptId,
        itemId: "item-test-x-01",
        flagged: true,
        flaggedItemIds: ["item-test-x-01"],
      },
      debrief,
    ]);
    render(
      <TestRunner
        lessonId="lesson-1-1"
        lessonTitle="The Agent Loop"
        itemCount={2}
        hasInProgressAttempt={false}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /begin test/i }));
    await screen.findByTestId("exam-scenario-pane");

    const scenario = screen.getByTestId("exam-scenario-pane");
    expect(scenario.textContent).toContain("Synthetic brief: a freight desk");
    expect(within(scenario).getByTestId("exhibit").textContent).toContain("if (done)");
    expect(within(scenario).queryAllByRole("radio")).toHaveLength(0);
    expect(within(scenario).queryAllByRole("textbox")).toHaveLength(0);

    const tutor = screen.getByTestId("tutor-dock");
    expect(tutor.getAttribute("data-locked")).toBe("true");
    expect(screen.queryByTestId("tutor-debrief-slot")).toBeNull();

    const pane = screen.getByTestId("question-pane");
    const radios = within(pane).getAllByRole("radio") as HTMLInputElement[];
    expect(radios).toHaveLength(4);
    expect(new Set(radios.map((r) => r.name)).size).toBe(1);
    fireEvent.click(radios[1] as HTMLInputElement);
    expect((radios[1] as HTMLInputElement).checked).toBe(true);
    fireEvent.click(radios[2] as HTMLInputElement);
    expect((radios[1] as HTMLInputElement).checked).toBe(false);

    const flag = within(pane).getByRole("button", { name: /flag for review/i });
    expect(flag.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(flag);
    expect(flag.getAttribute("aria-pressed")).toBe("true");

    const submit = screen.getByRole("button", { name: /submit test/i }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    const secondRadios = within(screen.getByTestId("question-pane")).getAllByRole("radio");
    fireEvent.click(secondRadios[0] as HTMLInputElement);
    expect(
      (screen.getByRole("button", { name: /submit test/i }) as HTMLButtonElement).disabled,
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /submit test/i }));

    await screen.findByTestId("test-debrief");
    const flagCall = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect(flagCall[0]).toBe(`/api/tests/attempts/${started.attemptId}`);
    expect(flagCall[1].method).toBe("PATCH");
    expect(JSON.parse(String(flagCall[1].body))).toEqual({
      itemId: "item-test-x-01",
      flagged: true,
    });
    const submitCall = fetchMock.mock.calls[2] as unknown as [string, RequestInit];
    const body = JSON.parse(String(submitCall[1].body));
    expect(body.answers).toEqual([
      { itemId: "item-test-x-01", selected: "C", flagged: true },
      { itemId: "item-test-x-02", selected: "A", flagged: false },
    ]);

    expect(screen.getByTestId("score").textContent).toContain("1 / 2");
    for (const letter of ["A", "B", "C", "D"]) {
      expect(screen.getAllByText(`Rationale for ${letter} on item-test-x-01`)).toHaveLength(1);
    }
    expect(screen.getByTestId("debrief-misconception-item-test-x-02").textContent).toContain(
      "Prose-based loop exit",
    );
    expect(screen.getByTestId("memory-summary").textContent).toContain("developing");
    expect(
      screen.getByRole("link", { name: /review in the lesson widget/i }).getAttribute("href"),
    ).toBe("/learn/lesson-1-1?from=test#lesson-widget");
    expect(screen.getByTestId("tutor-debrief-slot")).toBeTruthy();
    expect(screen.getByTestId("tutor-dock").getAttribute("data-locked")).toBe("false");
    await waitFor(() => expect(screen.getByRole("button", { name: /retake test/i })).toBeTruthy());
  });

  it("locks the Tutor on the intro screen while an in-progress attempt exists", () => {
    stubFetch([]);
    render(
      <TestRunner
        lessonId="lesson-1-1"
        lessonTitle="The Agent Loop"
        itemCount={2}
        hasInProgressAttempt
      />,
    );
    expect(screen.getByRole("button", { name: /resume test/i })).toBeTruthy();
    expect(screen.getByTestId("tutor-dock").getAttribute("data-locked")).toBe("true");
    expect(screen.queryByTestId("tutor-debrief-slot")).toBeNull();
  });

  it("does not show the graded debrief Tutor slot before a Test has started", () => {
    stubFetch([]);
    render(
      <TestRunner
        lessonId="lesson-1-1"
        lessonTitle="The Agent Loop"
        itemCount={2}
        hasInProgressAttempt={false}
      />,
    );
    expect(screen.queryByTestId("tutor-debrief-slot")).toBeNull();
  });

  it("shows a calm error when the server rejects a request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () => new Response(JSON.stringify({ error: "x", message: "Nope" }), { status: 500 }),
      ),
    );
    render(
      <TestRunner
        lessonId="lesson-1-1"
        lessonTitle="The Agent Loop"
        itemCount={2}
        hasInProgressAttempt={false}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /begin test/i }));
    expect((await screen.findByRole("alert")).textContent).toContain("Nope");
  });
});
