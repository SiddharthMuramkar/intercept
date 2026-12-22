import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { extractWidgetRefsFromMdx, loadPublicCurriculum } from "@/curriculum/loader";

describe("Seed Curriculum (6 Topics, Lesson 1.1, 4 Test Items) & Server-Only Key Isolation", () => {
  it("loads all 6 Topics, Lesson 1.1 (MDX + Simpler View + WidgetConfig + RuntimeNotes), and 4 sanitized public Test items", async () => {
    const pub = await loadPublicCurriculum();

    expect(pub.topics).toHaveLength(6);
    expect(pub.topics.map((t) => t.topicId)).toEqual([
      "topic-1-agentic-architecture",
      "topic-2-tool-design-mcp",
      "topic-3-claude-code-workflows",
      "topic-4-prompt-structured-output",
      "topic-5-context-reliability",
      "topic-6-exam-scenarios",
    ]);

    const lesson11 = pub.lessons.find((l) => l.lessonId === "lesson-1-1");
    expect(lesson11).toBeDefined();
    expect(lesson11?.status).toBe("verified");
    expect(lesson11?.taskStatementId).toBe("1.1");
    expect(lesson11?.widgetEngineId).toBe("agent-loop-stepper");
    expect(lesson11?.runtimeNotes.length).toBeGreaterThanOrEqual(1);
    expect(lesson11?.runtimeNotes[0]?.scope).toBe("runtime-note");
    expect(lesson11?.widgetRefTargets.length).toBeGreaterThanOrEqual(2);

    const parsedRefs = extractWidgetRefsFromMdx(lesson11?.lessonMdx ?? "");
    expect(parsedRefs.length).toBeGreaterThanOrEqual(2);

    const testItems = pub.items.filter((i) => i.lessonId === "lesson-1-1");
    expect(testItems).toHaveLength(4);
    for (const item of testItems) {
      expect(item.pool).toBe("test");
      expect(item.status).toBe("verified");
      // Strictly client-safe: zero key fields present
      expect("correctOption" in item).toBe(false);
      expect("winningRationale" in item).toBe(false);
      expect("distractorRationales" in item).toBe(false);
      expect("distractorMisconceptions" in item).toBe(false);
    }
  });

  it("physically blocks importing server-only key modules outside react-server runtime (Layer 2 defense)", () => {
    const keyFile = path.resolve(
      process.cwd(),
      "src/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-1.ts",
    );
    expect(fs.existsSync(keyFile)).toBe(true);

    // Without --conditions=react-server, importing a key module MUST throw server-only error
    let failedAsExpected = false;
    let stderrOutput = "";
    try {
      execFileSync("pnpm", ["exec", "tsx", "-e", `import(${JSON.stringify(keyFile)})`], {
        encoding: "utf8",
        stdio: "pipe",
      });
    } catch (error) {
      failedAsExpected = true;
      const err = error as { stderr?: string; stdout?: string; message?: string };
      stderrOutput = `${err.stderr ?? ""}${err.stdout ?? ""}${err.message ?? ""}`;
    }

    expect(failedAsExpected).toBe(true);
    expect(stderrOutput).toContain("This module cannot be imported from a Client Component module");
  });

  it("loads all 4 Lesson 1.1 server-only keys cleanly under react-server condition with balanced A/B/C/D answers", () => {
    const script = `
      (async () => {
        const { loadFullCurriculum } = await import("./src/curriculum/keys-loader.ts");
        const full = await loadFullCurriculum();
        const lesson11Ids = new Set(["item-test-1-1-01", "item-test-1-1-02", "item-test-1-1-03", "item-test-1-1-04"]);
        const lesson11Keys = full.keys.filter((k) => lesson11Ids.has(k.itemId));
        const letters = lesson11Keys.map((k) => k.correctOption).sort();
        console.log(JSON.stringify({
          totalCount: full.keys.length,
          count: lesson11Keys.length,
          letters,
          itemIds: lesson11Keys.map((k) => k.itemId).sort(),
          hasParity: full.keys.length === full.items.length,
        }));
      })();
    `;
    const tmpFile = path.join(os.tmpdir(), `intercept-key-check-${Date.now()}.mts`);
    try {
      const stdout = execFileSync(
        "pnpm",
        ["exec", "tsx", "--conditions=react-server", "-e", script],
        { encoding: "utf8", cwd: process.cwd(), stdio: "pipe" },
      ).trim();
      const parsed = JSON.parse(stdout) as {
        totalCount: number;
        count: number;
        letters: string[];
        itemIds: string[];
        hasParity: boolean;
      };
      expect(parsed.totalCount).toBeGreaterThanOrEqual(4);
      expect(parsed.hasParity).toBe(true);
      expect(parsed.count).toBe(4);
      expect(parsed.letters).toEqual(["A", "B", "C", "D"]);
      expect(parsed.itemIds).toEqual([
        "item-test-1-1-01",
        "item-test-1-1-02",
        "item-test-1-1-03",
        "item-test-1-1-04",
      ]);
    } finally {
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  });
});
