import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "dist");
const serverOnlyShim = path.join(root, "scripts", ".server-only-shim.mjs");

// Ensure runner COPY stages always see dist/worker directory as expected by Dockerfile checks.
fs.mkdirSync(path.join(outDir, "worker"), { recursive: true });
fs.writeFileSync(serverOnlyShim, "export {};\n", "utf8");

try {
  await build({
    root,
    logLevel: "warn",
    resolve: {
      alias: {
        "@": path.join(root, "src"),
        "server-only": serverOnlyShim,
      },
    },
    ssr: {
      noExternal: true,
      external: ["pg", "pg-boss"],
    },
    build: {
      target: "node26",
      outDir,
      emptyOutDir: false,
      ssr: path.join(root, "src", "worker", "index.ts"),
      rollupOptions: {
        // Only pg and pg-boss stay external (both are traced into .next/standalone/node_modules via
        // next.config.ts `serverExternalPackages`); all other deps bundle into dist/worker.js.
        external: [/^node:/, "pg", "pg-boss"],
        output: {
          entryFileNames: "worker.js",
          format: "es",
        },
      },
    },
  });
  console.info("Built worker bundle at dist/worker.js");
} finally {
  fs.rmSync(serverOnlyShim, { force: true });
}
