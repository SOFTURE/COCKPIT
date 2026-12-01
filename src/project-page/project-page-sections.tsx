// The sections of a project's page (FR-10), each a card as on Settings: the read failure's details, what waits for the owner
// (answered exactly as in the inbox), the active roadmap with its progress and open items, the queued roadmaps and
// the open changes. A roadmap opens inside COCKPIT; its file on the forge stays one click away on that view. Every
// list is the theme's list row (CT-19, CT-26): what the row is on the left, its state on top of the right column.
import { Badge, Button, List, ListEntry, ListItem, MiniProgress, Status } from "@softure-ai/theme-notion";
import { ArrowRight, CircleCheck, CircleDashed, CircleDot, CircleSlash, Circle, ExternalLink, type LucideIcon } from "lucide-react";
import { AppLink } from "../shell/app-link.tsx";
import type { ReactNode } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { AnswerFormProps } from "../inbox/answer-form.tsx";
import { getInboxSection, type InboxRow as InboxRowData } from "../inbox/build-inbox.ts";
import { InboxRow, type RowWakeProps } from "../inbox/inbox-row.tsx";
import { groupStatus, type StatusGroup } from "../roadmap/build-roadmap-view.ts";
import { InlineMarkdown } from "../shell/inline-markdown.tsx";
import { ItemIdColumns } from "../shell/item-id-columns.tsx";
import { SectionCard } from "../shell/section-card.tsx";
import type { ReadFailureDetail } from "../../modules/projects/reads.ts";
import type { ProjectPage, ProjectPageChange, ProjectPageFailure, ProjectPageItem, ProjectPageQueued, ProjectPageRoadmap } from "./build-project-page.ts";

type Copy = AppMessages["projectPage"];
type StatusCopy = AppMessages["roadmapView"];

/** A status keyword in words (`ready_to_merge` → "Ready to merge"); an unknown one with its underscores as spaces. */
export function describeStatus(copy: StatusCopy, status: string): string {
  return (copy.statuses as Readonly<Record<string, string>>)[status] ?? status.replaceAll("_", " ");
}
type FormatTime = (date: Date) => string;

/** 44 px on a phone, the theme's 28 px control from md up (as on Settings). */
export const ACTION_SIZE = "md:h-7 md:px-2.5";

/** The text colour of a roadmap status group, the same on the project page and the roadmap view. */
const STATUS_TEXT_COLORS: Readonly<Record<StatusGroup, "green" | "blue" | "red" | "gray">> = {
  done: "green",
  active: "blue",
  blocked: "red",
  ready: "gray",
  other: "gray",
};

const STATUS_ICONS: Readonly<Record<StatusGroup, LucideIcon>> = {
  done: CircleCheck,
  active: CircleDot,
  blocked: CircleSlash,
  ready: Circle,
  other: CircleDashed,
};

/** A roadmap status as a short coloured word with its icon (Notion-style), the same on the project page and the roadmap view. */
export function StatusPill({ group, children, title, isCount = false }: { readonly group: StatusGroup; readonly children: string; readonly title?: string; readonly isCount?: boolean }) {
  return (
    <span className="inline-flex min-w-0 shrink-0" data-stage={isCount ? undefined : true} data-group={group}>
      <Status color={STATUS_TEXT_COLORS[group]} icon={STATUS_ICONS[group]} title={title}>
        {children}
      </Status>
    </span>
  );
}

export function ExternalAnchor({ href, children, label }: { readonly href: string; readonly children: ReactNode; readonly label?: string }) {
  return (
    <a href={href} aria-label={label} className="inline-flex min-w-0 items-center gap-1 underline-offset-2 hover:underline" rel="noreferrer" target="_blank">
      {children}
    </a>
  );
}

/** A plain titled section, for pages that are not cards (the history). */
export function Section({ id, title, aside, children }: { readonly id: string; readonly title: string; readonly aside?: ReactNode; readonly children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-2">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={id} className="text-heading-3">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Muted({ children }: { readonly children: ReactNode }) {
  return <p className="text-small text-muted-foreground">{children}</p>;
}

/** An outline button that is a link: inside COCKPIT, or to the forge in a new tab. */
export function ActionLink({ href, children, isExternal = false }: { readonly href: string; readonly children: ReactNode; readonly isExternal?: boolean }) {
  return (
    <Button asChild variant="outline" size="touch" className={ACTION_SIZE}>
      {isExternal ? (
        <a href={href} rel="noreferrer" target="_blank">
          {children}
        </a>
      ) : (
        <AppLink href={href}>{children}</AppLink>
      )}
    </Button>
  );
}

/** Why the last read failed and what the page still shows: the `state_unreadable` row of the Error tab (RP-1). */
/** What exactly failed (RP-3), from the project's file or the forge: shown as text, never as markup. */
function FailureDetail({ detail, copy }: { readonly detail: ReadFailureDetail; readonly copy: Copy }) {
  if (detail.kind === "forge") {
    const code = copy.failureForgeCodes[detail.code];
    return (
      <Muted>
        {detail.status === null ? fillMessage(copy.failureForgeNoStatus, { code }) : fillMessage(copy.failureForgeStatus, { status: detail.status, code })}
      </Muted>
    );
  }
  return (
    <div className="grid gap-0.5" data-failure-detail="contract">
      <Muted>{`${copy.failureMismatches}:`}</Muted>
      <ul aria-label={copy.failureMismatches} className="grid list-disc gap-0.5 pl-5 text-small text-muted-foreground">
        {detail.mismatches.map((mismatch, index) => (
          // The same mismatch text can repeat (two entries failing alike), so its position keys it; the list never reorders.
          <li key={index} className="min-w-0 font-mono break-words">
            {mismatch}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReadFailureDetails({ failure, reason, statusWord, copy, formatTime }: {
  readonly failure: ProjectPageFailure;
  readonly reason: string;
  readonly statusWord: string;
  readonly copy: Copy;
  readonly formatTime: FormatTime;
}) {
  return (
    <div className="grid gap-1" data-read-failure={failure.status}>
      <Muted>{`${copy.failureTitle}: ${statusWord}`}</Muted>
      {reason === "" ? null : <Muted>{reason}</Muted>}
      {failure.detail === null ? null : <FailureDetail detail={failure.detail} copy={copy} />}
      <Muted>
        {`${fillMessage(copy.readAt, { time: formatTime(failure.readAt) })}. `}
        {failure.lastGoodAt === null ? copy.failureNothingKept : fillMessage(copy.failureKeeps, { time: formatTime(failure.lastGoodAt) })}
      </Muted>
    </div>
  );
}

function percentOf(done: number, total: number): number {
  return total <= 0 ? 0 : (done / total) * 100;
}

/** The counter of a roadmap as a bar with its words inside. */
export function RoadmapProgress({ done, total, copy }: { readonly done: number; readonly total: number; readonly copy: Copy }) {
  const counter = fillMessage(copy.roadmapCounter, { done, total });
  return (
    <MiniProgress
      value={percentOf(done, total)}
      label={counter}
      aria-label={copy.progressLabel}
      tone={done >= total && total > 0 ? "success" : undefined}
      className="w-36 shrink-0"
      data-counter={counter}
    />
  );
}

function RoadmapItemRow({ item, copy, statusCopy }: { readonly item: ProjectPageItem; readonly copy: Copy; readonly statusCopy: StatusCopy }) {
  const hasDetails = item.detail !== null || item.since !== null || item.link !== null;
  return (
    <ListItem>
      <ListEntry
        title={
          // The ID in its own column; the detail line starts where the outcome's text starts, never under the ID.
          <span className="block font-normal">
            <ItemIdColumns id={item.id} title={item.outcome === null ? null : <InlineMarkdown text={item.outcome} />}>
              {hasDetails ? (
                <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted-foreground" data-item-details>
                  {item.detail === null ? null : <span className="min-w-0 break-words">{item.detail}</span>}
                  {item.since === null ? null : <span>{fillMessage(copy.since, { date: item.since })}</span>}
                  {item.link === null ? null : (
                    <ExternalAnchor href={item.link}>
                      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                      {copy.openChange}
                    </ExternalAnchor>
                  )}
                </span>
              ) : null}
            </ItemIdColumns>
          </span>
        }
        data-item={item.id}
        status={
          <StatusPill group={groupStatus(item.status)} title={copy.stage}>
            {item.stage === item.status ? describeStatus(statusCopy, item.status) : item.stage}
          </StatusPill>
        }
      />
    </ListItem>
  );
}

export function RoadmapSection({ roadmap, copy, statusCopy }: { readonly roadmap: ProjectPageRoadmap | null; readonly copy: Copy; readonly statusCopy: StatusCopy }) {
  if (roadmap === null) {
    return <SectionCard id="active-roadmap" title={copy.roadmapTitle} description={copy.noRoadmap} />;
  }
  const name = roadmap.title ?? roadmap.slug ?? copy.roadmapTitle;
  return (
    <SectionCard
      id="active-roadmap"
      title={copy.roadmapTitle}
      description={roadmap.slug !== null && roadmap.title !== null ? `${roadmap.slug} · ${roadmap.title}` : name}
      action={
        <ActionLink href={roadmap.href}>
          {copy.openRoadmap}
          <ArrowRight aria-hidden="true" />
        </ActionLink>
      }
    >
      <div className="grid gap-3">
        <RoadmapProgress done={roadmap.done} total={roadmap.total} copy={copy} />
        {roadmap.items.length === 0 ? (
          <Muted>{copy.noOpenItems}</Muted>
        ) : (
          <List aria-label={copy.roadmapItemsLabel} density="roomy">
            {roadmap.items.map((item) => (
              <RoadmapItemRow key={item.id} item={item} copy={copy} statusCopy={statusCopy} />
            ))}
          </List>
        )}
      </div>
    </SectionCard>
  );
}

function QueuedRow({ roadmap, copy }: { readonly roadmap: ProjectPageQueued; readonly copy: Copy }) {
  return (
    <ListItem>
      <ListEntry
        title={roadmap.title ?? roadmap.slug}
        href={roadmap.href}
        linkComponent={AppLink}
        data-queued={roadmap.slug}
        status={<RoadmapProgress done={roadmap.done} total={roadmap.total} copy={copy} />}
        details={
          <span className="text-small text-muted-foreground">
            {roadmap.startCondition === null ? copy.noStartCondition : <InlineMarkdown text={fillMessage(copy.startCondition, { condition: roadmap.startCondition })} />}
          </span>
        }
      />
    </ListItem>
  );
}

export function QueuedSection({ queued, copy }: { readonly queued: readonly ProjectPageQueued[]; readonly copy: Copy }) {
  return (
    <SectionCard id="queued-roadmaps" title={copy.queuedTitle} count={queued.length} description={queued.length === 0 ? copy.noQueued : copy.queuedHint}>
      {queued.length === 0 ? undefined : (
        <List aria-label={copy.queuedLabel} density="roomy">
          {queued.map((roadmap) => (
            <QueuedRow key={roadmap.slug} roadmap={roadmap} copy={copy} />
          ))}
        </List>
      )}
    </SectionCard>
  );
}

function ChangeRow({ change, copy }: { readonly change: ProjectPageChange; readonly copy: Copy }) {
  return (
    <ListItem>
      <ListEntry
        title={change.title ?? change.changeId}
        data-change={change.changeId}
        status={
          change.stage === null ? null : (
            <Badge variant="tag" color="gray" title={copy.stage}>
              {change.stage}
            </Badge>
          )
        }
        details={
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted-foreground">
            <ExternalAnchor href={change.link}>
              <code className="min-w-0 break-all">{change.changeId}</code>
            </ExternalAnchor>
            {change.roadmapItem === null ? null : (
              <Badge variant="tag" color="blue">
                {change.roadmapItem}
              </Badge>
            )}
            {change.updated === null ? null : <span>{fillMessage(copy.changeUpdated, { date: change.updated })}</span>}
          </div>
        }
      />
    </ListItem>
  );
}

export function ChangesSection({ changes, copy }: { readonly changes: readonly ProjectPageChange[]; readonly copy: Copy }) {
  return (
    <SectionCard id="open-changes" title={copy.changesTitle} count={changes.length} description={changes.length === 0 ? copy.noChanges : undefined}>
      {changes.length === 0 ? undefined : (
        <List aria-label={copy.changesLabel} density="roomy">
          {changes.map((change) => (
            <ChangeRow key={change.changeId} change={change} copy={copy} />
          ))}
        </List>
      )}
    </SectionCard>
  );
}

export function EntriesSection({ page, copy, inboxCopy, answerAction, wake, formatDay }: {
  readonly page: ProjectPage;
  readonly copy: Copy;
  readonly inboxCopy: AppMessages["inbox"];
  readonly answerAction: AnswerFormProps["action"];
  /** Shows each answered entry's routine fires with a Retry (CT-10). */
  readonly wake?: RowWakeProps;
  /** An entry's `since` day in the app's locale. */
  readonly formatDay?: (day: string) => string;
}) {
  // The same grouping and count as the inbox and the sidebar (getInboxSection).
  const waiting = page.entries.filter((row) => getInboxSection(row) === "waiting");
  const answered = page.entries.filter((row) => getInboxSection(row) === "answered");
  const deferred = page.entries.filter((row) => getInboxSection(row) === "deferred");
  const groups = [
    { id: "answered-entries", title: inboxCopy.answeredTitle, label: inboxCopy.answeredLabel, rows: answered, wake },
    { id: "deferred-entries", title: inboxCopy.deferredTitle, label: inboxCopy.deferredLabel, rows: deferred, wake: undefined },
  ].filter((group) => group.rows.length > 0);
  return (
    <SectionCard
      id="waiting-for-you"
      title={copy.entriesTitle}
      count={waiting.length}
      description={waiting.length === 0 ? copy.noEntries : copy.entriesHint}
    >
      {waiting.length === 0 && groups.length === 0 ? undefined : (
        <div className="grid gap-4">
          {waiting.length === 0 ? null : (
            <List aria-label={copy.entriesLabel} density="roomy">
              {waiting.map((row) => (
                <InboxRow key={row.entry.id} row={row} copy={inboxCopy} answerAction={answerAction} showProject={false} wake={wake} formatDay={formatDay} />
              ))}
            </List>
          )}
          {groups.map((group) => (
            <EntryGroup key={group.id} {...group} copy={inboxCopy} answerAction={answerAction} formatDay={formatDay} />
          ))}
        </div>
      )}
    </SectionCard>
  );
}

/** A titled group of the project's entries under "Waiting for you": answered or put off, with its own count. */
function EntryGroup({ id, title, label, rows, copy, answerAction, wake, formatDay }: {
  readonly id: string;
  readonly title: string;
  readonly label: string;
  readonly rows: readonly InboxRowData[];
  readonly copy: AppMessages["inbox"];
  readonly answerAction: AnswerFormProps["action"];
  readonly wake: RowWakeProps | undefined;
  readonly formatDay: ((day: string) => string) | undefined;
}) {
  return (
    <section aria-labelledby={id} className="grid gap-1">
      <h3 id={id} className="flex items-center gap-2 text-small font-medium text-muted-foreground">
        {title}
        <Badge variant="tag" color="gray" data-count>
          {rows.length}
        </Badge>
      </h3>
      <List aria-label={label} density="roomy">
        {rows.map((row) => (
          <InboxRow key={row.entry.id} row={row} copy={copy} answerAction={answerAction} showProject={false} wake={wake} formatDay={formatDay} />
        ))}
      </List>
    </section>
  );
}
