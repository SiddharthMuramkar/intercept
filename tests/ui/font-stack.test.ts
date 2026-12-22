import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Spec #18: Geist is the UI sans face with Inter as its fallback.
describe("design tokens: sans font stack", () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), "src/app/globals.css"), "utf8");

  it("--font-sans lists Geist, then Inter, then system fallbacks", () => {
    const decl = css.match(/--font-sans:\s*([^;]+);/)?.[1] ?? "";
    const families = decl.split(",").map((f) => f.trim());
    expect(families.slice(0, 2)).toEqual(["var(--font-geist)", "Inter"]);
    expect(families).toContain("system-ui");
  });

  it("body text uses the --font-sans stack so the fallback applies", () => {
    const body = css.match(/\nbody\s*{([^}]*)}/)?.[1] ?? "";
    expect(body).toMatch(/font-family:\s*var\(--font-sans\)/);
  });
});
