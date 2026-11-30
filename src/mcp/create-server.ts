// The production MCP server: the screens' own loaders, the inbox's answer rule, the panel's broadcast rule and the
// build info of ops.
import "server-only";
import { systemClock } from "@softure-ai/core";
import { readBuildInfo } from "@softure-ai/ops/server";
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { getDatabase } from "../database.ts";
import { loadInbox } from "../inbox/load-inbox.ts";
import { loadOverview } from "../overview/load-overview.ts";
import { getForgeClient } from "../projects/forge-access.ts";
import { getWakeDependencies } from "../routines/wake-access.ts";
import { answerAsAccount } from "./answer-as-account.ts";
import { sendBroadcastAsAccount } from "./broadcast-as-account.ts";
import { createCockpitServerFactory } from "./cockpit-server.ts";

export const createServer = createCockpitServerFactory({
  reader: { readInbox: loadInbox, readOverview: loadOverview },
  answer: async (request) => {
    const { db } = await getDatabase();
    return answerAsAccount({ db, client: getForgeClient(), clock: systemClock, request, wake: await getWakeDependencies() });
  },
  send: async (request) => {
    const { db } = await getDatabase();
    return sendBroadcastAsAccount({ db, client: getForgeClient(), clock: systemClock, request, wake: await getWakeDependencies() });
  },
  appOrigin: config.appOrigin,
  buildInfo: () => readBuildInfo(),
  messages: getMessages(config.locale),
});
