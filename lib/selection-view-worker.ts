import type { RecordedView } from "./firebase/selection-views";
import { HOT_VIEW_COUNT, type SelectionDoc } from "./selections";

type Dependencies = {
  record: (id: string) => Promise<RecordedView | null>;
  send: (selection: SelectionDoc, count: number) => Promise<void>;
  configured: () => boolean;
  log: (message: string, detail: { id: string; error?: unknown }) => void;
};

/**
 * One after-response job owns both the transaction and the notification.
 * The counter remains the source of truth: only the transaction that commits
 * view three may mail the office. A retry is limited to the mail transport;
 * repeating the transaction would count a second visit by mistake.
 */
export async function processSelectionView(id: string, deps: Dependencies): Promise<void> {
  let view: RecordedView | null;
  try {
    view = await deps.record(id);
  } catch (error) {
    deps.log("[selections] view not recorded", {
      id,
      error: error instanceof Error ? error.message : error,
    });
    return;
  }

  if (!view || view.viewCount !== HOT_VIEW_COUNT) return;
  if (!deps.configured()) {
    deps.log("[selections] RESEND_API_KEY is not set - no hot alert sent", { id });
    return;
  }

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await deps.send(view.selection, view.viewCount);
      return;
    } catch (error) {
      deps.log(
        attempt === 1
          ? "[selections] hot alert failed, retrying once"
          : "[selections] hot alert failed after retry",
        { id, error: error instanceof Error ? error.message : error },
      );
    }
  }
}
