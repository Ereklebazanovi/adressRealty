import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { projects } from "../lib/demo-projects.ts";
import { locales } from "../lib/i18n.ts";
import { scanStaticProjects } from "./static-project-scan.mjs";

/**
 * This is deliberately a post-build gate, not just a source-code assertion:
 * a harmless-looking label import can drag the demo portfolio through a
 * client boundary, and only the emitted assets reveal that mistake.
 */
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const needles = [...new Set(
  projects.flatMap(({ name, slug }) => [name, slug])
    .flatMap((value) => [value, JSON.stringify(value).slice(1, -1), encodeURIComponent(value)])
    .filter(Boolean),
)];
const { failures, files } = await scanStaticProjects(root, needles, locales);
if (failures.length) {
  for (const { file, value } of failures.slice(0, 30)) {
    console.error(`[static-projects] ${file} contains ${JSON.stringify(value)}`);
  }
  if (failures.length > 30) console.error(`...and ${failures.length - 30} more matches`);
  process.exitCode = 1;
} else {
  console.log(`[static-projects] ${files} assets checked; no repo project names or slugs found.`);
}
