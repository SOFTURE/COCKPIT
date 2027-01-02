// The production MCP server: the screens' own loaders (broadcasts and the board included), the inbox's answer rule, the panel's
// broadcast and retry rules, the roadmap page's promotion and the build info of ops.
import "server-only";
import { systemClock } from "@softure-ai/core";
import { readBuildInfo } from "@softure-ai/ops/server";
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { loadBroadcast, loadBroadcasts } from "../broadcast/load-broadcasts.ts";
import { loadCiUsage } from "../ci-usage/load-ci-usage.ts";
import { getDatabase } from "../database.ts";
import { findReads } from "../../modules/projects/reads.ts";
import { loadInbox } from "../inbox/load-inbox.ts";
import { loadOverview } from "../overview/load-overview.ts";
import { loadPlanBoard } from "../plan/load-plan-board.ts";
import { parseStoredState } from "../project-page/build-project-page.ts";
import { getForgeClient } from "../projects/forge-access.ts";
import { loadProjectGroups } from "../projects/load-project-groups.ts";
import { loadWatchedRepositories } from "../projects/load-repositories.ts";
import { loadRoadmapView } from "../roadmap/load-roadmap-view.ts";
import type { ProjectState } from "../state/state-schema.ts";
import { getWakeDependencies } from "../routines/wake-access.ts";
import { answerAsAccount } from "./answer-as-account.ts";
import { sendBroadcastAsAccount } from "./broadcast-as-account.ts";
import { promoteAsAccount } from "./roadmap-promote-tool.ts";
import { retryAsAccount } from "./retry-as-account.ts";
import { createCockpitServerFactory } from "./cockpit-server.ts";

/** Each watched project's stored state from the scan's reads: the database only. */
async function readProjectStates(): Promise<ReadonlyMap<string, ProjectState | null>> {
  const { db } = await getDatabase();
  const reads = await findReads(db);
  if (!reads.ok) {
    throw new Error(`readProjectStates: reading the scan reads failed (${reads.error})`);
  }
  return new Map(reads.value.map((read) => [read.key, parseStoredState(read)]));
}

/** One roadmap through the roadmap page's loader; null for a repository no longer watched or an unknown slug. */
async function readRoadmap(projectKey: string, slug: string) {
  const repository = (await loadWatchedRepositories()).find((candidate) => candidate.key === projectKey);
  return repository === undefined ? null : loadRoadmapView(repository, slug);
}

export const createServer = createCockpitServerFactory({
  reader: { readInbox: loadInbox, readOverview: loadOverview, readCiUsage: loadCiUsage, readProjectStates, readRoadmap, readBroadcasts: loadBroadcasts, readBroadcast: loadBroadcast, readPlanBoard: loadPlanBoard, readProjectGroups: loadProjectGroups },
  answer: async (request) => {
    const { db } = await getDatabase();
    return answerAsAccount({ db, client: getForgeClient(), clock: systemClock, request, wake: await getWakeDependencies() });
  },
  send: async (request) => {
    const { db } = await getDatabase();
    return sendBroadcastAsAccount({ db, client: getForgeClient(), clock: systemClock, request, wake: await getWakeDependencies() });
  },
  retry: async (request) => {
    const { db } = await getDatabase();
    return retryAsAccount({ context: { db, clock: systemClock, config }, client: getForgeClient(), request, wake: await getWakeDependencies() });
  },
  promote: async (request) => {
    const { db } = await getDatabase();
    return promoteAsAccount({ db, deps: { client: getForgeClient(), readRoadmap, getWake: getWakeDependencies }, request });
  },
  buildInfo: () => readBuildInfo(),
  messages: getMessages(config.locale),
  appOrigin: config.appOrigin,
});
