// Settings → Team (FR-16): the members, with remove. COCKPIT sends no mail, so there is no invitation: the operator adds
// a teammate by creating their account. Admin only: anyone else gets Next's "not found", so the screen does not reveal
// that it exists.
import { ADMIN_ROLE } from "@softure-ai/auth";
import { requireRole } from "@softure-ai/auth/next";
import { Alert, AlertDescription } from "@softure-ai/theme-notion";
import { connection } from "next/server";
import { getMessages } from "../../../../messages/index.ts";
import config from "../../../../softure.config.ts";
import { PageLayout } from "../../../../src/shell/page-layout.tsx";
import { SectionCard } from "../../../../src/shell/section-card.tsx";
import { getDatabase } from "../../../../src/database.ts";
import { createTimeFormatter } from "../../../../src/projects/format-time.ts";
import { MemberList } from "../../../../src/team/member-list.tsx";
import { listMembers } from "../../../../src/team/members.ts";
import { TEAM_NOTICE_PARAM } from "../../../../src/team/team-notice.ts";
import { removeMemberAction } from "./actions.ts";

const TEAM_ERRORS = ["cannot_remove_yourself", "member_not_found", "storage_failed"] as const;
type TeamError = (typeof TEAM_ERRORS)[number];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function readParam(params: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const value = params[name];
  return typeof value === "string" ? value : undefined;
}

export default async function TeamPage({ searchParams }: { readonly searchParams: SearchParams }) {
  const admin = await requireRole(ADMIN_ROLE);
  await connection();
  const messages = getMessages(config.locale);
  const copy = messages.team;
  const { db } = await getDatabase();
  const [members, params] = await Promise.all([listMembers(db), searchParams]);
  if (!members.ok) {
    throw new Error("TeamPage: listing the team's members failed");
  }
  const teamNotice = readParam(params, TEAM_NOTICE_PARAM);
  const teamError = TEAM_ERRORS.find((code): code is TeamError => code === teamNotice);
  const formatTime = createTimeFormatter(config.locale, config.timezone);
  return (
    <PageLayout
      title={copy.title}
      crumbsLabel={messages.projectPage.crumbsLabel}
      crumbs={[{ label: messages.settings.title, href: "/settings" }, { label: copy.title }]}
      description={copy.description}
    >
      {teamNotice === "removed" ? (
        <Alert>
          <AlertDescription>{copy.removedNotice}</AlertDescription>
        </Alert>
      ) : null}
      {teamError === undefined ? null : (
        <Alert variant="destructive">
          <AlertDescription>{copy.errors[teamError]}</AlertDescription>
        </Alert>
      )}
      <SectionCard id="members-heading" title={copy.membersHeading} description={copy.membersHint} count={members.value.length}>
        <MemberList members={members.value} currentUserId={admin.id} copy={copy} formatTime={formatTime} removeAction={removeMemberAction} />
      </SectionCard>
    </PageLayout>
  );
}
