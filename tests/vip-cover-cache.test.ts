import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

it("gives successful blurred covers a year of immutable CDN caching", () => {
  const source = readFileSync(new URL("../app/api/vip-cover/[key]/route.ts", import.meta.url), "utf8");
  assert.match(source, /"cache-control": "public, max-age=31536000, s-maxage=31536000, immutable"/);
  assert.match(source, /vipCoverKey\(entry\.slug, entry\.image\)/);
});
