// The production MCP server: the screens' own loaders (broadcasts included), the inbox's answer rule and the build info of ops.
import "server-only";
import { systemClock } from "@softure-ai/core";
import { readBuildInfo } from "@softure-ai/ops/server";
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { loadBroadcast, loadBroadcasts } from "../broadcast/load-broadcasts.ts";
import { getDatabase } from "../database.ts";
import { loadInbox } from "../inbox/load-inbox.ts";
import { loadOverview } from "../overview/load-overview.ts";
import { getForgeClient } from "../projects/forge-access.ts";
import { getWakeDependencies } from "../routines/wake-access.ts";
import { answerAsAccount } from "./answer-as-account.ts";
import { createCockpitServerFactory } from "./cockpit-server.ts";

export const createServer = createCockpitServerFactory({
  reader: { readInbox: loadInbox, readOverview: loadOverview, readBroadcasts: loadBroadcasts, readBroadcast: loadBroadcast },
  answer: async (request) => {
    const { db } = await getDatabase();
    return answerAsAccount({ db, client: getForgeClient(), clock: systemClock, request, wake: await getWakeDependencies() });
  },
  buildInfo: () => readBuildInfo(),
  messages: getMessages(config.locale),
});
