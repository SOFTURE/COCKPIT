// The board for the signed-in owner (PL-1): the projects in overview order, the scan's stored reads (state and the
// last good cockpit issues), never a forge call on a page view.
import "server-only";
import { connection } from "next/server";
import { findReads } from "../../modules/projects/reads.ts";
import { getDatabase } from "../database.ts";
import { loadInbox } from "../inbox/load-inbox.ts";
import { loadOverview } from "../overview/load-overview.ts";
import { buildPlanBoard, type PlanBoard, type PlanGroupFilter } from "./build-plan-board.ts";

export async function loadPlanBoard(filter: PlanGroupFilter): Promise<PlanBoard> {
  // Request-time data: never read while the build prerenders.
  await connection();
  const { db } = await getDatabase();
  const [overview, reads] = await Promise.all([loadInbox().then(loadOverview), findReads(db)]);
  if (!reads.ok) {
    throw new Error(`loadPlanBoard: reading the scan reads failed (${reads.error})`);
  }
  return buildPlanBoard({
    projects: overview.rows.map((row) => ({ key: row.key, fullName: row.fullName, groupId: row.groupId })),
    reads: reads.value.map((read) => ({ key: read.key, state: read.state, issues: read.issues })),
    filter,
  });
}
