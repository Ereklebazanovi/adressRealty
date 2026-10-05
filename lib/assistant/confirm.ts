import "server-only";
import { draftDiff, draftToPublishable } from "../project-draft";
import type { StoredDraft } from "../firebase/project-drafts";

/** This path requires the broker's reviewed version. It is not registered
 * as a model tool. New publication uses the existing browser transaction;
 * edits use the existing atomic broker-token applyEdit transaction. */
export async function reviewedDraft(store: { getOwn(id: string): Promise<StoredDraft> }, id: string, updateTime: string) {
  const stored = await store.getOwn(id);
  if (stored.updateTime !== updateTime) throw new Error("პროექტი შეიცვალა. დადასტურებამდე თავიდან გადაამოწმეთ.");
  const prepared = draftToPublishable(stored.draft);
  if (prepared.problems.length) throw new Error("პროექტში დარჩენილი კითხვები და მონაცემები გადაამოწმეთ.");
  return { stored, prepared, diff: stored.draft.kind === "edit" ? draftDiff(stored.draft) : null };
}
