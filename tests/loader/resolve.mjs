/**
 * Module resolution for the unit tests, the part Next.js does for the app.
 *
 * Node 24 runs TypeScript itself (type stripping), so the tests need no
 * compiler and no test framework - only two things Node will not do on its
 * own: the `@/` alias from tsconfig, and extensionless relative imports
 * (`./data` for `./data.ts`), which the bundler allows and Node does not.
 * Bare package names pass through untouched.
 *
 * `.tsx` resolves too, but Node cannot strip JSX: a test that imports a
 * component will fail to load. Test the logic the component calls instead.
 */
import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CANDIDATES = ["", ".ts", ".tsx", "/index.ts"];

export async function resolve(specifier, context, next) {
  // Next replaces this marker at build time. Node's logic tests need the
  // server module itself, not the marker package's deliberate throw.
  if (specifier === "server-only") {
    return next(pathToFileURL(resolvePath(ROOT, "tests/loader/server-only.mjs")).href, context);
  }
  let base = null;
  if (specifier.startsWith("@/")) {
    base = resolvePath(ROOT, specifier.slice(2));
  } else if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (base) {
    for (const suffix of CANDIDATES) {
      const candidate = base + suffix;
      if (existsSync(candidate) && !candidate.endsWith("/")) {
        try {
          return await next(pathToFileURL(candidate).href, context);
        } catch {
          // A directory matched the bare name; keep trying the suffixes.
        }
      }
    }
  }
  try {
    return await next(specifier, context);
  } catch (error) {
    // `next/server` names a file, not an export: the `next` package has no
    // `exports` map, so the bundler finds `next/server.js` and Node's ESM
    // resolver, which never guesses an extension, does not. Retrying with
    // `.js` is what lets `proxy.ts` be tested at all.
    if (
      error?.code === "ERR_MODULE_NOT_FOUND" &&
      !specifier.startsWith(".") &&
      !specifier.startsWith("@/") &&
      !specifier.endsWith(".js")
    ) {
      return next(`${specifier}.js`, context);
    }
    throw error;
  }
}
