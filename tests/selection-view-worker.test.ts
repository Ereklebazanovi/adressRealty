import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { RecordedView } from "@/lib/firebase/selection-views";
import type { SelectionDoc } from "@/lib/selections";
import { processSelectionView } from "@/lib/selection-view-worker";

const selection = { id: "AbCdEfGhIjKl" } as SelectionDoc;
const hot: RecordedView = { viewCount: 3, selection };

describe("selection view after-response worker", () => {
  it("waits for a late third-view transaction before deciding to alert", async () => {
    let finish!: (view: RecordedView | null) => void;
    const record = () => new Promise<RecordedView | null>((resolve) => { finish = resolve; });
    const sent: number[] = [];
    const job = processSelectionView(selection.id, {
      record,
      send: async (_selection, count) => { sent.push(count); },
      configured: () => true,
      log: () => assert.fail("a successful view should not log"),
    });
    assert.deepEqual(sent, []);
    finish(hot);
    await job;
    assert.deepEqual(sent, [3]);
  });

  it("sends once only for the transaction that reached three", async () => {
    const sent: number[] = [];
    for (const count of [1, 2, 3, 4, 5]) {
      await processSelectionView(selection.id, {
        record: async () => ({ viewCount: count, selection }),
        send: async (_selection, value) => { sent.push(value); },
        configured: () => true,
        log: () => assert.fail("a successful view should not log"),
      });
    }
    assert.deepEqual(sent, [3]);
  });

  it("retries Resend once and logs both failures if it still fails", async () => {
    const logs: string[] = [];
    let sends = 0;
    await processSelectionView(selection.id, {
      record: async () => hot,
      send: async () => { sends += 1; throw new Error("Resend unavailable"); },
      configured: () => true,
      log: (message) => { logs.push(message); },
    });
    assert.equal(sends, 2);
    assert.match(logs[0], /retrying once/);
    assert.match(logs[1], /failed after retry/);
  });

  it("does not repeat the transaction when the first mail attempt fails", async () => {
    let records = 0;
    let sends = 0;
    await processSelectionView(selection.id, {
      record: async () => { records += 1; return hot; },
      send: async () => { if (++sends === 1) throw new Error("temporary"); },
      configured: () => true,
      log: () => {},
    });
    assert.equal(records, 1);
    assert.equal(sends, 2);
  });

  it("logs a failed write and never emails a view it did not record", async () => {
    const logs: string[] = [];
    await processSelectionView(selection.id, {
      record: async () => { throw new Error("Firestore unavailable"); },
      send: async () => assert.fail("no mail without a committed view"),
      configured: () => true,
      log: (message) => { logs.push(message); },
    });
    assert.deepEqual(logs, ["[selections] view not recorded"]);
  });

  it("has no separate eight-second race around the Firestore transaction", () => {
    const source = readFileSync(new URL("../lib/firebase/selection-views.ts", import.meta.url), "utf8");
    assert.doesNotMatch(source, /Promise\.race|TIMEOUT_MS/);
  });
});
