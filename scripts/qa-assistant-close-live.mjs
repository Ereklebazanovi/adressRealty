import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";

/** Production GETs only. Real publication and its cache refresh need the
 * user's separately approved Downtown run, not a synthetic live write. */
const base = "https://adressrealty.com", output = "artifacts/qa/assistant-close-live";
await mkdir(output, { recursive: true });
const results = [];
for (const path of ["/admin/assistant", "/admin/login", "/ka/projects/cinema-city", "/api/admin/assistant"]) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(30_000) });
  const body = await response.text(), expected = path.startsWith("/api/") ? 401 : 200;
  assert.equal(response.status, expected, `${path} HTTP ${response.status}`);
  if (expected === 401) assert.match(JSON.parse(body).error, /[Ⴀ-ჿ]/u, "Office sign-in refusal must be Georgian");
  results.push({ path, status: response.status, ...(expected === 401 ? { error: JSON.parse(body).error } : {}) });
}
await writeFile(output + "/smoke.json", JSON.stringify({ checkedAt: new Date().toISOString(), results, paidCalls: 0, liveWrites: 0 }, null, 2));
process.stdout.write("Production pages: 200; assistant unauthenticated GET: 401 with Georgian sign-in refusal. No paid calls or live writes.\n");
