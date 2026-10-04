import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import cacheKeys from "next/dist/server/lib/route-cache-key.js";

/**
 * Build adapters do not always emit vip.rsc beside vip.html. Inventory the
 * actual VIP artefacts, including segmented RSC directories. With an adapter,
 * Next 16.3 writes these under route-cache using a source-route hash, not the
 * legacy app directory. Use the installed Next helper rather than copying
 * that private naming algorithm. HTML remains mandatory for every locale.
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
    const prefixes = [
      join(root, ".next", "server", "app", locale, "vip"),
      join(root, ".next", "server", cacheKeys.getRouteCacheKey(`/${locale}/vip`, { kind: "APP_PAGE", sourceRoute: "/[locale]/vip/page" })),
    ];
    let htmlFound = false;
    for (const prefix of prefixes) {
      const directory = dirname(prefix), name = basename(prefix);
      let entries;
      try { entries = await readdir(directory, { withFileTypes: true }); }
      catch (error) { if (error.code === "ENOENT") continue; throw error; }
      htmlFound ||= entries.some(entry => entry.name === `${name}.html` && entry.isFile());
      for (const entry of entries.filter(entry => entry.name.startsWith(`${name}.`))) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) await scan(path);
        else if (entry.isFile()) await check(path);
      }
    }
    if (!htmlFound) throw new Error(`Missing public VIP HTML for ${locale}`);
  }
  return { files, failures };
}
