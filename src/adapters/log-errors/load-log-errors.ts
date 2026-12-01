// One watched project's log errors for its page (GH-4), from the adapters' stored reads.
import "server-only";
import { connection } from "next/server";
import { findAdapterReads } from "../../../modules/adapters/reads.ts";
import { getDatabase } from "../../database.ts";
import { getLogErrorsView, type LogErrorsView } from "./log-errors-view.ts";

export async function loadProjectLogErrors(key: string): Promise<LogErrorsView> {
  // Request-time data: never read while the build prerenders.
  await connection();
  const { db } = await getDatabase();
  const reads = await findAdapterReads(db);
  if (!reads.ok) {
    throw new Error(`loadProjectLogErrors: reading the adapter reads of ${key} failed`);
  }
  return getLogErrorsView(reads.value, key);
}
