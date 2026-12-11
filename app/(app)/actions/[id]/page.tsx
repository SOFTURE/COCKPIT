// One workflow run (WD-1..WD-3): the workflow and its inputs, and every project it ran in, as dispatched (with the run
// it started and that run's state, refreshed by the scan) or failed (the HTTP status and a Retry). A message broadcast
// lives on Broadcast: a link to it here lands on its Broadcast page.
import { ADMIN_ROLE } from "@softure-ai/auth";
import { hasRole, requireUser } from "@softure-ai/auth/next";
import { notFound, redirect } from "next/navigation";
import { getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { BroadcastDetail } from "../../../../src/broadcast/broadcast-detail.tsx";
import { ACTIONS_PAGE, getBroadcastPath } from "../../../../src/broadcast/broadcast-path.ts";
import { loadBroadcast } from "../../../../src/broadcast/load-broadcasts.ts";
import { canRetryBroadcastSend } from "../../../../src/broadcast/broadcast-retry-access.ts";
import { createTimeFormatter } from "../../../../src/projects/format-time.ts";
import { retryBroadcastSendAction } from "../../broadcast/actions.ts";
import { retryIssueWakeAction } from "../../routines/actions.ts";

export default async function WorkflowRunPage({ params }: { readonly params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [broadcast, isAdmin] = await Promise.all([loadBroadcast(id), hasRole(ADMIN_ROLE)]);
  if (broadcast === null) {
    notFound();
  }
  if (broadcast.kind !== "workflow") {
    redirect(getBroadcastPath(broadcast.kind, broadcast.id));
  }
  const messages = getMessages(config.locale);
  return (
    <BroadcastDetail
      broadcast={broadcast}
      messages={messages}
      back={{ label: messages.actions.back, href: ACTIONS_PAGE }}
      projectsLabel={messages.actions.projectsLabel}
      actions={{ retryFire: retryIssueWakeAction, retrySend: retryBroadcastSendAction }}
      canRetrySend={canRetryBroadcastSend({ userId: user.id, isAdmin }, broadcast)}
      formatTime={createTimeFormatter(config.locale, config.timezone)}
    />
  );
}
