import { requireUser } from "@softure-ai/auth/next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { getMessages } from "../../messages/index.ts";
import config from "../../softure.config.ts";
import { DEFAULT_FORGE_API_URL } from "../../src/forge/client.ts";
import { getForgeWebUrl } from "../../src/forge/web-url.ts";
import { loadInbox } from "../../src/inbox/load-inbox.ts";
import { loadOverview } from "../../src/overview/load-overview.ts";
import { createGroupCollator, groupProjects } from "../../src/projects/group-projects.ts";
import { loadProjectGroups } from "../../src/projects/load-project-groups.ts";
import { loadWatchedRepositories } from "../../src/projects/load-repositories.ts";
import { loadScanProgress } from "../../src/scan/load-scan-progress.ts";
import { AppShell } from "../../src/shell/app-shell.tsx";
import { OutboundLinkProvider } from "../../src/shell/outbound-link.tsx";
import { RefreshControl } from "../../src/shell/refresh-control.tsx";
import { isSidebarOpenByDefault, SIDEBAR_STATE_COOKIE } from "../../src/shell/sidebar-state.ts";
import { ProjectStatusIcon } from "../../src/status/project-status-badge.tsx";
import { scanNowAction } from "./scan-status/actions.ts";

/** Every screen of the app: a signed-in owner only (requireUser redirects anyone else to the login page). */
export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const user = await requireUser();
  const messages = getMessages(config.locale);
  const [repositories, groups, inbox, scanProgress, cookieStore] = await Promise.all([
    loadWatchedRepositories(),
    loadProjectGroups(),
    loadInbox(),
    loadScanProgress(),
    cookies(),
  ]);
  const overview = await loadOverview(inbox);
  const projects = repositories.map((repository) => {
    const status = overview.statusByKey.get(repository.key);
    return {
      slug: repository.fullName,
      name: repository.fullName,
      groupId: repository.groupId,
      statusIcon: status === undefined ? undefined : <ProjectStatusIcon status={status} copy={messages.overview} />,
    };
  });
  // CT-33: the sidebar shows the projects in the owner's groups; it keeps this order and groups nothing itself.
  const projectSections = groupProjects(projects, groups, { collator: createGroupCollator(config.locale) });
  return (
    <AppShell
      copy={messages.shell}
      email={user.email}
      inboxCount={inbox.unansweredCount}
      isSidebarOpen={isSidebarOpenByDefault(cookieStore.get(SIDEBAR_STATE_COOKIE)?.value)}
      projectSections={projectSections}
      headerActions={<RefreshControl copy={messages.refresh} initial={scanProgress} action={scanNowAction} />}
    >
      {/* BD-3: every link that leaves COCKPIT tells the forge from other sites by this origin. */}
      <OutboundLinkProvider forgeWebUrl={getForgeWebUrl(process.env.FORGE_API_URL ?? DEFAULT_FORGE_API_URL)} forgeHint={messages.forgeLink.hint} newTabHint={messages.forgeLink.newTabHint}>
        {children}
      </OutboundLinkProvider>
    </AppShell>
  );
}
