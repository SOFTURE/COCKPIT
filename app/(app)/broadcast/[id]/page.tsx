// One broadcast (CV-1): its message and every project it went to, as sent (issue link), done (issue closed) or failed
// (reason and a retry that never creates a second issue); each issue shows its project's routine fires with a Retry
// (CT-10). A workflow run lives on Actions: an old link to it here lands on its Actions page.
import { ADMIN_ROLE } from "@softure-ai/auth";
import { hasRole, requireUser } from "@softure-ai/auth/next";
import { notFound, redirect } from "next/navigation";
import { getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { BroadcastDetail } from "../../../../src/broadcast/broadcast-detail.tsx";
import { BROADCAST_PAGE, getBroadcastPath } from "../../../../src/broadcast/broadcast-path.ts";
import { loadBroadcast } from "../../../../src/broadcast/load-broadcasts.ts";
import { canRetryBroadcastSend } from "../../../../src/broadcast/broadcast-retry-access.ts";
import { createTimeFormatter } from "../../../../src/projects/format-time.ts";
import { retryIssueWakeAction } from "../../routines/actions.ts";
import { retryBroadcastSendAction } from "../actions.ts";

export default async function BroadcastDetailPage({ params }: { readonly params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const [broadcast, isAdmin] = await Promise.all([loadBroadcast(id), hasRole(ADMIN_ROLE)]);
  if (broadcast === null) {
    notFound();
  }
  if (broadcast.kind !== "issue") {
    redirect(getBroadcastPath(broadcast.kind, broadcast.id));
  }
  const messages = getMessages(config.locale);
  return (
    <BroadcastDetail
      broadcast={broadcast}
      messages={messages}
      back={{ label: messages.broadcast.back, href: BROADCAST_PAGE }}
      projectsLabel={messages.broadcast.projectsLabel}
      actions={{ retryFire: retryIssueWakeAction, retrySend: retryBroadcastSendAction }}
      canRetrySend={canRetryBroadcastSend({ userId: user.id, isAdmin }, broadcast)}
      formatTime={createTimeFormatter(config.locale, config.timezone)}
    />
  );
}
