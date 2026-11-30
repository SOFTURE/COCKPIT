// The one line that sums a broadcast up on the list and the detail page: an issue broadcast counts its sends (CV-1), a
// workflow broadcast the runs it started (WD-3), with the cancelled ones only when there are any.
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { BroadcastView } from "./build-broadcast-view.ts";

export function getBroadcastSummary(copy: AppMessages["broadcast"], broadcast: Pick<BroadcastView, "counts" | "runCounts">): string {
  const { counts, runCounts } = broadcast;
  if (runCounts === null) {
    return fillMessage(copy.summary, { sent: counts.sent + counts.sending + counts.dispatched, done: counts.done, failed: counts.failed });
  }
  const runs = fillMessage(copy.runSummary, { passed: runCounts.passed, running: runCounts.running, failed: runCounts.failed });
  return runCounts.cancelled === 0 ? runs : `${runs} · ${fillMessage(copy.runSummaryCancelled, { cancelled: runCounts.cancelled })}`;
}
