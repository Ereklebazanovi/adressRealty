import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

/**
 * Build adapters do not always emit vip.rsc beside vip.html. Inventory the
 * actual VIP artefacts, including segmented RSC directories, rather than
 * skipping serialization or requiring one adapter's filename. HTML remains
 * mandatory so a wrong build root cannot quietly pass an empty scan.
 */
export async function scanStaticProjects(root, needles, locales) {
  const failures = [];
  let files = 0;
  async function check(path) {
    files += 1;
    const content = await readFile(path);
    for (const value of needles) {
      if (content.includes(Buffer.from(value))) failures.push({ file: relative(root, path), value });
    }
  }
  async function scan(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await scan(path);
      else if (entry.isFile()) await check(path);
    }
  }
  await scan(join(root, ".next", "static"));
  for (const locale of locales) {
    const directory = join(root, ".next", "server", "app", locale);
    const entries = await readdir(directory, { withFileTypes: true });
    if (!entries.some(entry => entry.name === "vip.html" && entry.isFile())) {
      throw new Error(`Missing public VIP HTML for ${locale}`);
    }
    for (const entry of entries.filter(entry => entry.name.startsWith("vip."))) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) await scan(path);
      else if (entry.isFile()) await check(path);
    }
  }
  return { files, failures };
}
