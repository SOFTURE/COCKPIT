// The broadcast pages' data, from COCKPIT's own tables (sends and routine fires) and the scan's stored reads (no forge call).
import "server-only";
import { connection } from "next/server";
import { findBroadcast, findBroadcasts, findSends } from "../../modules/projects/broadcasts.ts";
import { findRepositories } from "../../modules/projects/queries.ts";
import { findReads } from "../../modules/projects/reads.ts";
import { findFires, type StoredFire } from "../../modules/projects/routines.ts";
import type { StoredSend } from "../../modules/projects/broadcasts.ts";
import { getDatabase } from "../database.ts";
import { buildBroadcastView, toWatchedIssues, type BroadcastView } from "./build-broadcast-view.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every broadcast, newest first, with the state of each of its sends. */
export async function loadBroadcasts(): Promise<BroadcastView[]> {
  // Request-time data: never read while the build prerenders.
  await connection();
  const { db } = await getDatabase();
  const [broadcasts, sends, repositories, reads] = await Promise.all([findBroadcasts(db), findSends(db, null), findRepositories(db), findReads(db)]);
  if (!broadcasts.ok || !sends.ok || !repositories.ok || !reads.ok) {
    throw new Error("loadBroadcasts: reading the broadcasts, their sends, the watched projects or their reads failed");
  }
  const fires = await findSendFires(sends.value);
  const projects = toWatchedIssues(repositories.value, reads.value);
  return broadcasts.value.map((broadcast) => buildBroadcastView(broadcast, sends.value, projects, fires));
}

/** One broadcast, or null when `id` names none. */
export async function loadBroadcast(id: string): Promise<BroadcastView | null> {
  await connection();
  if (!UUID_PATTERN.test(id)) {
    return null;
  }
  const { db } = await getDatabase();
  const [broadcast, sends, repositories, reads] = await Promise.all([findBroadcast(db, id), findSends(db, id), findRepositories(db), findReads(db)]);
  if (!broadcast.ok || !sends.ok || !repositories.ok || !reads.ok) {
    throw new Error(`loadBroadcast: reading broadcast ${id} failed`);
  }
  if (broadcast.value === null) {
    return null;
  }
  return buildBroadcastView(broadcast.value, sends.value, toWatchedIssues(repositories.value, reads.value), await findSendFires(sends.value));
}

/** The routine fires of every sent send's issue (CT-10). */
async function findSendFires(sends: readonly StoredSend[]): Promise<StoredFire[]> {
  const { db } = await getDatabase();
  const fires = await findFires(
    db,
    sends.flatMap((send) => (send.issueNumber === null ? [] : [{ repositoryKey: send.repositoryKey, issueNumber: send.issueNumber }])),
  );
  if (!fires.ok) {
    throw new Error("loadBroadcasts: reading the routine fires of the sent broadcasts failed");
  }
  return fires.value;
}
