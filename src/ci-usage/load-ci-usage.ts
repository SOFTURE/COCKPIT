// The month's CI usage and the unconfirmed budget notice for the signed-in owner, from what the passes stored.
import "server-only";
import { systemClock } from "@softure-ai/core";
import { connection } from "next/server";
import { cache } from "react";
import { findThresholdNotice, type ThresholdNotice } from "../../modules/ci-usage/budget.ts";
import { CI_USAGE_SETTINGS } from "../../softure.config.ts";
import { getDatabase } from "../database.ts";
import type { CiUsage } from "./build-ci-usage.ts";
import { readCiUsage } from "./measure-ci-usage.ts";

async function readUsage(): Promise<CiUsage> {
  // Request-time data: never read while the build prerenders.
  await connection();
  const { db } = await getDatabase();
  const usage = await readCiUsage({ db, settings: CI_USAGE_SETTINGS, now: systemClock.now() });
  if (!usage.ok) {
    throw new Error(`loadCiUsage: reading the month's CI usage failed (${usage.error})`);
  }
  return usage.value;
}

export const loadCiUsage = cache(readUsage);

export async function loadThresholdNotice(): Promise<ThresholdNotice | null> {
  await connection();
  const { db } = await getDatabase();
  const notice = await findThresholdNotice(db);
  if (!notice.ok) {
    throw new Error(`loadThresholdNotice: reading the budget notice failed (${notice.error})`);
  }
  return notice.value;
}
