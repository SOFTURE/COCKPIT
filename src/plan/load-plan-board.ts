// The board for the signed-in owner (PL-1): the projects in overview order, the scan's stored reads (state and the
// last good cockpit issues), never a forge call on a page view. The owner's picks (PL-2) fill Next in the owner's
// order; a pick that no longer belongs there (done, gone, promoted, started) is dropped here.
import "server-only";
import { createLogger } from "@softure-ai/observability";
import { connection } from "next/server";
import { deletePlanPicks, findPlanPicks } from "../../modules/projects/plan-picks.ts";
import { findReads } from "../../modules/projects/reads.ts";
import { getDatabase } from "../database.ts";
import { loadInbox } from "../inbox/load-inbox.ts";
import { loadOverview } from "../overview/load-overview.ts";
import { buildPlanBoard, type PlanBoard, type PlanGroupFilter } from "./build-plan-board.ts";
import { findStalePicks, getPickKey } from "./plan-picks.ts";

const logger = createLogger("plan");

export async function loadPlanBoard(filter: PlanGroupFilter): Promise<PlanBoard> {
  // Request-time data: never read while the build prerenders.
  await connection();
  const { db } = await getDatabase();
  const [overview, reads, picks] = await Promise.all([loadInbox().then(loadOverview), findReads(db), findPlanPicks(db)]);
  if (!reads.ok) {
    throw new Error(`loadPlanBoard: reading the scan reads failed (${reads.error})`);
  }
  if (!picks.ok) {
    throw new Error(`loadPlanBoard: reading the plan picks failed (${picks.error})`);
  }
  const planReads = reads.value.map((read) => ({ key: read.key, state: read.state, issues: read.issues }));
  const stale = findStalePicks({ reads: planReads, picks: picks.value });
  if (stale.length > 0) {
    // The board shows the right columns either way (a stale pick is placed by its status); a failed drop is retried next read.
    const dropped = await deletePlanPicks(db, stale);
    if (!dropped.ok) {
      logger.warn("dropping stale plan picks failed", { count: stale.length, code: dropped.error });
    }
  }
  const staleKeys = new Set(stale.map(getPickKey));
  return buildPlanBoard({
    projects: overview.rows.map((row) => ({ key: row.key, fullName: row.fullName, groupId: row.groupId })),
    reads: planReads,
    filter,
    picks: picks.value.map(getPickKey).filter((key) => !staleKeys.has(key)),
  });
}
