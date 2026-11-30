// The Error tab of a broken project's page (RP-1): one card titled with the broken status, one theme list row per
// reason (the same row anatomy as the inbox and the roadmap rows): the reason's sentence on the left, its short word
// in the broken status's colour on the right, and its evidence below as quiet meta with one link per evidence. The
// card's one primary action asks the project to fix itself (RP-2).
import { List, ListEntry, ListItem, Status } from "@softure-ai/theme-notion";
import { ArrowRight, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { describeDoctor, describeRun } from "../overview/describe-overview-row.ts";
import { AppLink } from "../shell/app-link.tsx";
import { SectionCard } from "../shell/section-card.tsx";
import { STATUS_LOOKS } from "../status/status-look.ts";
import type { ErrorReason } from "./error-reasons.ts";
import { ExternalAnchor, Muted, ReadFailureDetails } from "./project-page-sections.tsx";

type FormatTime = (date: Date) => string;

export interface ErrorTabCopy {
  readonly projectPage: AppMessages["projectPage"];
  readonly overview: AppMessages["overview"];
  readonly scan: AppMessages["scan"];
}

export interface ErrorTabProps {
  readonly reasons: readonly ErrorReason[];
  readonly copy: ErrorTabCopy;
  readonly formatTime: FormatTime;
  /** The project's Production tab, where the firing alerts' health read is shown. */
  readonly productionHref: string;
  /** The card's one primary action: the repair button, or the open repair issue's link (RP-2). */
  readonly action?: ReactNode;
}

function Meta({ children }: { readonly children: ReactNode }) {
  return <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted-foreground">{children}</div>;
}

function External({ href, children }: { readonly href: string; readonly children: string }) {
  return (
    <ExternalAnchor href={href}>
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
      {children}
    </ExternalAnchor>
  );
}

function getTitle(entry: ErrorReason, copy: ErrorTabCopy["projectPage"]["errorTab"]): string {
  if (entry.reason === "ci_failed" && entry.run.pullRequest !== null) {
    return fillMessage(copy.ciFailedFromPullRequest, { number: entry.run.pullRequest.number });
  }
  return copy.reasons[entry.reason];
}

function Evidence({ entry, copy, formatTime, productionHref }: { readonly entry: ErrorReason } & Omit<ErrorTabProps, "reasons" | "action">) {
  const tab = copy.projectPage.errorTab;
  switch (entry.reason) {
    case "state_unreadable":
      return entry.failure === null ? (
        <Muted>{tab.stateNotParsed}</Muted>
      ) : (
        <ReadFailureDetails
          failure={entry.failure}
          reason={copy.scan.reasons[entry.failure.status]}
          statusWord={copy.scan.status[entry.failure.status]}
          copy={copy.projectPage}
          formatTime={formatTime}
        />
      );
    case "ci_failed":
      return (
        <Meta>
          <span>{describeRun(copy.overview, copy.overview.ci, entry.run, formatTime)}</span>
          <External href={entry.run.url}>{tab.openRun}</External>
          {entry.run.pullRequest === null ? null : (
            <External href={entry.run.pullRequest.url}>{fillMessage(tab.openPullRequest, { number: entry.run.pullRequest.number })}</External>
          )}
        </Meta>
      );
    case "doctor_failing": {
      const { text, hint } = describeDoctor(copy.overview, entry.doctor);
      return (
        <Meta>
          <span>{hint === undefined ? text : `${text}: ${hint}`}</span>
          {entry.doctor.url === null ? <span>{tab.noDoctorLink}</span> : <External href={entry.doctor.url}>{tab.openDoctor}</External>}
        </Meta>
      );
    }
    case "unhealthy":
      return (
        <Meta>
          <span className="min-w-0 break-words">{fillMessage(tab.firing, { alerts: entry.firing.join(", ") })}</span>
          <AppLink href={productionHref} className="inline-flex items-center gap-1 underline-offset-2 hover:underline">
            {tab.openProduction}
            <ArrowRight aria-hidden="true" className="size-3.5 shrink-0" />
          </AppLink>
        </Meta>
      );
  }
}

export function ErrorTab({ reasons, copy, formatTime, productionHref, action }: ErrorTabProps) {
  const tab = copy.projectPage.errorTab;
  const look = STATUS_LOOKS.broken;
  return (
    <SectionCard id="project-error" title={copy.overview.statuses.broken} count={reasons.length} description={tab.hint} action={action} actionPlacement="stack">
      <List aria-label={tab.reasonsLabel} density="roomy">
        {reasons.map((entry) => (
          <ListItem key={entry.reason}>
            <ListEntry
              title={getTitle(entry, tab)}
              data-broken-reason={entry.reason}
              status={
                <Status color={look.color} icon={look.icon}>
                  {tab.labels[entry.reason]}
                </Status>
              }
              details={<Evidence entry={entry} copy={copy} formatTime={formatTime} productionHref={productionHref} />}
            />
          </ListItem>
        ))}
      </List>
    </SectionCard>
  );
}
