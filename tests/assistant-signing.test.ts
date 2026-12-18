import assert from "node:assert/strict";
import test from "node:test";
import type { StagedSource } from "../lib/assistant/types";

// Replacing the Anthropic key on 2026-11-02 left every earlier assistant
// record unverifiable, and one of them was enough to stop the conversation
// list. These pin both halves of the fix in lib/signing-key.ts: a separate
// signing secret survives a key change, and without one an old record is
// left out of the lists instead of taking them down.
for (const key of ["API_KEY", "AUTH_DOMAIN", "PROJECT_ID", "STORAGE_BUCKET", "MESSAGING_SENDER_ID", "APP_ID"]) process.env[`NEXT_PUBLIC_FIREBASE_${key}`] = "cut-test";
const { OfficeConversationStore } = await import("../lib/assistant/office-store");
const { AssistantCutStore } = await import("../lib/assistant/cut-store");
const { encodeFields } = await import("../lib/firebase/project-drafts");
const { mockAssistantRest } = await import("./helpers/assistant-rest");

const source = (id: string): StagedSource => ({ id: id.repeat(64), partId: `part-${id}`, name: "prices.pdf", origin: "drop", kind: "pdf",
  mediaType: "application/pdf", page: 1, rows: 0, fileId: `file_${id}`, hash: "b".repeat(64), createdAt: Date.now() } as StagedSource);

test("without a signing secret, a replaced API key hides old records instead of breaking the lists", async () => {
  delete process.env.ASSISTANT_SIGNING_SECRET;
  process.env.ANTHROPIC_API_KEY = "old-key-not-a-credential";
  const net = mockAssistantRest(), owner = new OfficeConversationStore("broker", "mock-token");
  try {
    const shared = await owner.create(); await owner.share(shared.stored.draft.id, "Founder", 0, [], true);
    const legacy = await owner.create();
    await owner.saveSource({ ...source("a"), conversationId: legacy.stored.draft.id });
    net.docs.set("assistantCuts/broker/conversations/old", { name: "projects/cut-test/databases/(default)/documents/assistantCuts/broker/conversations/old",
      fields: encodeFields({ conversationId: "old", slug: "", total: 0, turnKey: "", turnCount: 0, draftHash: "", cuts: [], seal: "sealed-under-the-old-key" }), updateTime: "2026-10-07T10:00:00.000001Z" });

    process.env.ANTHROPIC_API_KEY = "new-key-not-a-credential";
    const fresh = await owner.create(); await owner.share(fresh.stored.draft.id, "Founder", 0, [], true);
    await owner.saveSource({ ...source("c"), conversationId: fresh.stored.draft.id });

    assert.deepEqual((await owner.listOffice()).map(row => row.id), [fresh.stored.draft.id]);
    assert.deepEqual((await owner.sources()).map(s => s.id), [source("c").id]);
    assert.deepEqual(await new AssistantCutStore("broker", "mock-token").cleanupCuts(), { removed: [], failed: [] });
    // An old ledger is still never spendable.
    await assert.rejects(() => owner.getLedger(legacy.stored.draft.id), /ვერ დადასტურდა/);
  } finally { net.restore(); }
});

test("with a signing secret, replacing the API key keeps every record readable", async () => {
  process.env.ASSISTANT_SIGNING_SECRET = "office-signing-secret-not-a-credential";
  process.env.ANTHROPIC_API_KEY = "old-key-not-a-credential";
  const net = mockAssistantRest(), owner = new OfficeConversationStore("broker", "mock-token");
  try {
    const created = await owner.create(), id = created.stored.draft.id;
    await owner.share(id, "Founder", 0, [], true);
    await owner.saveSource({ ...source("d"), conversationId: id });
    process.env.ANTHROPIC_API_KEY = "new-key-not-a-credential";
    assert.deepEqual((await owner.listOffice()).map(row => row.id), [id]);
    assert.equal((await owner.getLedger(id)).value.spent, 0);
    assert.deepEqual((await owner.ownSources(id)).map(s => s.id), [source("d").id]);
  } finally { net.restore(); delete process.env.ASSISTANT_SIGNING_SECRET; }
});
