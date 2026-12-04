// Answered earlier: the answers whose entry has left its project's queue, for a week after they were given
// (`getRecentHistory`), across every project. Opened from the quiet link in the inbox's header; the crumbs lead back.
import { requireUser } from "@softure-ai/auth/next";
import { List } from "@softure-ai/theme-notion";
import { History } from "lucide-react";
import { getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { AnsweredEarlierRow } from "../../../../src/inbox/answered-earlier-row.tsx";
import { getRecentHistory } from "../../../../src/inbox/inbox-view.ts";
import { loadInbox } from "../../../../src/inbox/load-inbox.ts";
import { EmptyState } from "../../../../src/shell/empty-page.tsx";
import { PageLayout } from "../../../../src/shell/page-layout.tsx";
import { SectionCard } from "../../../../src/shell/section-card.tsx";

export default async function InboxHistoryPage() {
  await requireUser();
  const copy = getMessages(config.locale).inbox;
  const inbox = await loadInbox();
  const history = getRecentHistory(inbox.history, new Date());
  return (
    <PageLayout
      title={copy.historyTitle}
      crumbsLabel={copy.crumbsLabel}
      crumbs={[{ label: copy.title, href: "/inbox" }, { label: copy.historyTitle }]}
      description={copy.historyHint}
    >
      {history.length === 0 ? (
        <EmptyState icon={History} title={copy.historyEmptyTitle} description={copy.historyEmptyDescription} />
      ) : (
        <SectionCard id="answered-earlier" title={copy.historyTitle} count={history.length}>
          <List aria-label={copy.historyLabel} density="roomy">
            {history.map((answer) => (
              <AnsweredEarlierRow key={`${answer.projectName}#${String(answer.issueNumber)}`} answer={answer} copy={copy} />
            ))}
          </List>
        </SectionCard>
      )}
    </PageLayout>
  );
}
