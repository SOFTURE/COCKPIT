// The watched repositories for a screen; a failed read is a bug to surface, not an empty list.
import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { findRepositories, type WatchedRepository } from "../../modules/projects/queries.ts";
import { getDatabase } from "../database.ts";

async function readWatchedRepositories(): Promise<WatchedRepository[]> {
  // Request-time data: never read while the build prerenders.
  await connection();
  const { db } = await getDatabase();
  const result = await findRepositories(db);
  if (!result.ok) {
    throw new Error(`loadWatchedRepositories: listing watched repositories failed (${result.error})`);
  }
  return result.value;
}

/** Read once per request: the layout and the page both ask for it. */
export const loadWatchedRepositories = cache(readWatchedRepositories);
