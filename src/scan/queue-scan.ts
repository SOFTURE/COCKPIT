// Queues a run of the scan schedule now, joining one that is already waiting: "Scan now", and adding a watched
// repository so its first read does not wait for the next period.
import { runScheduleNow, type JobsContext, type RunScheduleNowResult } from "@softure-ai/jobs/server";
import { createLogger } from "@softure-ai/observability";
import { CI_USAGE_QUEUE } from "../ci-usage/ci-usage-queue.ts";
import { SCAN_QUEUE } from "./scan-queue.ts";

const logger = createLogger("scan");

export type ScanOrigin = "manual" | "repository_added";

export async function queueScan(context: JobsContext, origin: ScanOrigin = "manual"): Promise<RunScheduleNowResult> {
  const queued = await runScheduleNow(context, SCAN_QUEUE, { origin });
  if (queued.ok) {
    logger.info("scan queued", { origin });
  } else {
    logger.error("queueing a scan failed", { origin, code: queued.error });
  }
  // The CI usage is read beside the scan (FR-18); a failure here leaves it to its next period and is no failed scan.
  const usage = await runScheduleNow(context, CI_USAGE_QUEUE, { origin });
  if (!usage.ok) {
    logger.error("queueing the ci usage pass failed", { origin, code: usage.error });
  }
  return queued;
}
