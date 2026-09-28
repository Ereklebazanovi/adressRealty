import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { projects } from "../lib/demo-projects.ts";
import { locales } from "../lib/i18n.ts";

/**
 * This is deliberately a post-build gate, not just a source-code assertion:
 * a harmless-looking label import can drag the demo portfolio through a
 * client boundary, and only the emitted assets reveal that mistake.
 */
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const staticRoot = join(root, ".next", "static");
const needles = [...new Set(
  projects.flatMap(({ name, slug }) => [name, slug])
    .flatMap((value) => [value, JSON.stringify(value).slice(1, -1), encodeURIComponent(value)])
    .filter(Boolean),
)];
const failures = [];
let files = 0;

async function scan(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await scan(path);
    } else if (entry.isFile()) {
      files += 1;
      const content = await readFile(path);
      for (const value of needles) {
        if (content.includes(Buffer.from(value))) {
          failures.push({ file: relative(root, path), value });
        }
      }
    }
  }
}

await scan(staticRoot);

// The public VIP page is prerendered. Check its HTML and RSC serialization
// too: static JS is not the only route by which server data reaches a browser.
for (const locale of locales) {
  for (const extension of ["rsc", "html"]) {
    const path = join(root, ".next", "server", "app", locale, `vip.${extension}`);
    const content = await readFile(path);
    for (const value of needles) {
      if (content.includes(Buffer.from(value))) {
        failures.push({ file: relative(root, path), value });
      }
    }
  }
}
if (failures.length) {
  for (const { file, value } of failures.slice(0, 30)) {
    console.error(`[static-projects] ${file} contains ${JSON.stringify(value)}`);
  }
  if (failures.length > 30) console.error(`...and ${failures.length - 30} more matches`);
  process.exitCode = 1;
} else {
  console.log(`[static-projects] ${files} assets checked; no repo project names or slugs found.`);
}
