import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { WIDGET_ENGINE_IDS, type WidgetEngineId } from "@/curriculum/registries";
import { verifyCurriculum } from "@/curriculum/verifier";
import type { WidgetEngine } from "@/widgets/contract";

async function discoverRegisteredWidgetEngines(
  widgetsRootDir = path.resolve(process.cwd(), "src/widgets/engines"),
): Promise<Map<WidgetEngineId, WidgetEngine>> {
  const engines = new Map<WidgetEngineId, WidgetEngine>();
  if (!fs.existsSync(widgetsRootDir)) {
    return engines;
  }

  for (const engineId of WIDGET_ENGINE_IDS) {
    const candidate = path.join(widgetsRootDir, engineId, "engine.ts");
    if (!fs.existsSync(candidate)) {
      continue;
    }
    const mod = (await import(pathToFileURL(candidate).href)) as { engine?: WidgetEngine };
    if (mod.engine && mod.engine.kind === engineId) {
      engines.set(engineId, mod.engine);
    }
  }
  return engines;
}

function parseArgs(argv: readonly string[]): {
  release: boolean;
  postBuildDir?: string;
} {
  let release = false;
  let postBuildDir: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--release") {
      release = true;
    } else if (arg === "--post-build") {
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        postBuildDir = path.resolve(process.cwd(), next);
        i += 1;
      } else {
        postBuildDir = path.resolve(process.cwd(), ".next/static");
      }
    }
  }

  return { release, ...(postBuildDir ? { postBuildDir } : {}) };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const dataset = await loadFullCurriculum();
  const widgetEngines = await discoverRegisteredWidgetEngines();

  const report = verifyCurriculum(dataset, {
    release: args.release,
    widgetEngines,
    srcRoot: path.resolve(process.cwd(), "src"),
    ...(args.postBuildDir ? { postBuildDir: args.postBuildDir } : {}),
  });

  const modeLabel = args.release ? "RELEASE" : "PR";
  console.info(
    `[curriculum:verify:${modeLabel}] Topics=${report.summary.verifiedTopicsCount}/${report.summary.topicsCount} ` +
      `Lessons=${report.summary.verifiedLessonsCount}/${report.summary.lessonsCount} ` +
      `Items=${report.summary.verifiedItemsCount} verified (${report.summary.activeItemsCount} active, ${report.summary.retiredItemsCount} retired) ` +
      `Pools(test=${report.summary.poolCounts.test}, drill=${report.summary.poolCounts.drill}, mock=${report.summary.poolCounts.mock}) ` +
      `WidgetDryRuns=${report.summary.widgetDryRunsPassed}`,
  );

  if (report.issues.length > 0) {
    for (const issue of report.issues) {
      const prefix = issue.severity === "error" ? "ERROR" : "WARN";
      const targetStr = issue.target ? ` (${issue.target})` : "";
      console.error(`  [${prefix}] ${issue.code}${targetStr}: ${issue.message}`);
    }
  }

  if (!report.ok) {
    process.exit(1);
  }
  console.info(`[curriculum:verify:${modeLabel}] PASS`);
}

main().catch((error) => {
  console.error("[curriculum:verify] Fatal error:", error);
  process.exit(1);
});
