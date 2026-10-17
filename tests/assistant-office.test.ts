import assert from "node:assert/strict";
import test from "node:test";
import { transcriptChunks } from "../lib/assistant-transcript";

for (const key of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "cut-test";
process.env.ANTHROPIC_API_KEY = "mock-office-sealing-key";
const { OfficeConversationStore } = await import("../lib/assistant/office-store");
const { mockAssistantRest } = await import("./helpers/assistant-rest");

test("long visible messages split below document limit without splitting Unicode or leaking SDK evidence", () => {
  const text = "ქართული 😀".repeat(100000);
  const chunks = transcriptChunks([{ role: "user", text, files: ["NEXT.pdf"] }]);
  assert.ok(Buffer.byteLength(text) > 1048576);
  assert.equal(chunks.map(c => c.text).join(""), text);
  assert.ok(chunks.every(c => Buffer.byteLength(JSON.stringify(c)) < 40000));
  assert.equal(chunks[0].files, "NEXT.pdf");
  assert.equal(chunks[1].files, "");
});

test("new shared chats are office-readable; old chats stay owner-only; mutations and unknown fields are refused", async () => {
  const net = mockAssistantRest(), owner = new OfficeConversationStore("broker", "mock-token"), other = new OfficeConversationStore("other-broker", "mock-token");
  try {
    const legacy = await owner.create(), created = await owner.create(), id = created.stored.draft.id;
    let revision = await owner.share(id, "Founder", 0, [], true);
    revision = await owner.share(id, "Founder", 2, transcriptChunks([{ role: "user", text: "Read this", files: ["prices.pdf"] }, { role: "assistant", text: "Please confirm the date" }]), false, revision);
    const view = await other.readOffice(id);
    assert.equal(view.row.ownerName, "Founder");
    assert.equal(view.transcript[0].files?.[0], "prices.pdf");
    assert.equal(view.transcript[1].text, "Please confirm the date");
    assert.deepEqual((await other.listOffice()).map(r => r.id), [id]);
    assert.equal((await owner.listOffice()).find(r => r.id === legacy.stored.draft.id)?.hasTranscript, false);
    await assert.rejects(() => other.readOffice(legacy.stored.draft.id), /owner|belong|უფლება|Access|საკუთარ/i);
    await assert.rejects(() => other.share(id, "Other", 0, []));
    await assert.rejects(() => owner.share(legacy.stored.draft.id, "Founder", 0, []), /ძველი/);
    await assert.rejects(() => owner.share(id, "Founder", 1, [{ index: 0, role: "user", text: "hi", files: "", data: "secret bytes" }]));
    await assert.rejects(() => owner.share(id, "Founder", 1, [{ index: 0, role: "user", text: "x".repeat(6001), files: "" }]));
    await assert.rejects(() => other.deleteOffice(id));
    const long = transcriptChunks([{ role: "assistant", text: "😀".repeat(6000 * 105), files: ["long.pdf"] }]);
    for (let i = 0; i < long.length; i += 40) revision = await owner.share(id, "Founder", long.length, long.slice(i, i + 40), false, revision);
    let cursor = 0, recovered = "", pages = 0;
    do { const page = await other.readOffice(id, cursor); assert.ok(page.transcript.length <= 40); recovered += page.transcript.map(m => m.text).join(""); pages++; cursor = page.next ?? 0; } while (cursor);
    assert.equal(pages, 3); assert.equal(recovered, "😀".repeat(6000 * 105));
    await owner.deleteOffice(id);
    assert.ok(![...net.docs.keys()].some(p => p.startsWith(`assistantConversations/${id}`)));
  } finally { net.restore(); }
});

test("a stale device cannot replace or truncate a newer office transcript", async () => {
  const net = mockAssistantRest(), owner = new OfficeConversationStore("broker", "mock-token");
  try {
    const { stored } = await owner.create(), id = stored.draft.id;
    const old = await owner.share(id, "Founder", 0, [], true);
    const fresh = await owner.share(id, "Founder", 1, transcriptChunks([{ role: "user", text: "Phone's newest instruction" }]), false, old);
    const before = structuredClone(net.docs), commits = net.commits.length;
    for (const revision of [old, undefined, 123]) await assert.rejects(owner.share(id, "Founder", 0, [], false, revision), /სხვა მოწყობილობაზე/);
    assert.equal(net.commits.length, commits); assert.deepEqual(net.docs, before);
    assert.equal((await owner.readOffice(id)).row.updateTime, fresh);
    assert.equal((await owner.readOffice(id)).transcript[0].text, "Phone's newest instruction");
  } finally { net.restore(); }
});
