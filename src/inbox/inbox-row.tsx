// One inbox entry as a compact row (CT-19, CT-26, readable inbox): the item and a short title, one quiet line of facts
// (project, kind, added date and age, source roadmap), and once answered a second line with the answer's issue and who
// answered (CT-24); on top of the right column its answer state and the issue's routine fires, under it "Details and
// answer" or Retry. The title and that button open a dialog with the whole entry, where it comes from, what each answer
// does, and the answer buttons. `data-entry` names the project and the id, because entry ids repeat across projects.
import { Badge, Status } from "@softure-ai/theme-notion";
import { History } from "lucide-react";
import type { ReactNode } from "react";
import { AnswerStateBadge } from "./answer-state-badge.tsx";
import { AppLink } from "../shell/app-link.tsx";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { InlineMarkdown } from "../shell/inline-markdown.tsx";
import { AnswerForm, type AnswerFormProps } from "./answer-form.tsx";
import { getAnswerLabel } from "./answer-label.ts";
import type { InboxRow as InboxRowData } from "./build-inbox.ts";
import { describeAge } from "./describe-age.ts";
import { IssueFireBadges, RetryWakeForm } from "../routines/wake-chip.tsx";
import { AnswerFacts, DeferredFacts, stripDeferralMarker } from "./answer-facts.tsx";
import { getEntrySummary } from "./entry-summary.ts";
import { InboxEntryDialog } from "./inbox-entry-dialog.tsx";

/** What an answered row needs to show its issue's routine fires with a Retry (CT-10). */
export interface RowWakeProps {
  readonly copy: AppMessages["wake"];
  readonly retryAction: (formData: FormData) => Promise<void>;
  readonly formatTime: (date: Date) => string;
}

export interface InboxRowProps {
  readonly row: InboxRowData;
  readonly copy: AppMessages["inbox"];
  readonly answerAction: AnswerFormProps["action"];
  /** False on the project's own page, where the project is known. */
  readonly showProject?: boolean;
  /** Shows the answer issue's routine fires; left out, they are not shown. */
  readonly wake?: RowWakeProps;
  /** The entry's `since` day in the app's locale; left out, the day shows as the project wrote it. */
  readonly formatDay?: (day: string) => string;
}

/** The file a source points at, without its folders or its `#section`: the full source stays in the title. */
export function getSourceLabel(source: string): string {
  const [file = source] = source.split("#");
  return file.split("/").at(-1) ?? file;
}

const KIND_COLORS = { word: "purple", decision: "blue", step: "gray", secret: "red" } as const;

interface AnswerSide {
  readonly status: ReactNode;
  /** The answer form, in the dialog; null once the entry is answered. */
  readonly form: ReactNode;
  /** Controls that stay on the row (Retry). */
  readonly actions: ReactNode;
  /** The answer's facts for the muted lines on the left: its issue and who answered. */
  readonly facts: ReactNode;
}

function getAnswerSide({ row, copy, answerAction, wake }: InboxRowProps): AnswerSide {
  const { entry, answer } = row;
  const form = (
    <AnswerForm
      copy={copy}
      projectKey={row.projectKey}
      projectName={row.projectName}
      entryId={entry.id}
      entryText={entry.text}
      entryKind={entry.kind}
      action={answerAction}
    />
  );
  switch (answer.kind) {
    case "open":
      return { status: null, form, actions: null, facts: null };
    case "sending":
      return { status: <AnswerStateBadge state="sending" copy={copy} />, form: null, actions: null, facts: null };
    case "deferred":
      return {
        status: <AnswerStateBadge state="deferred" copy={copy} />,
        form,
        actions: null,
        facts: <DeferredFacts copy={copy} issueNumber={answer.issueNumber} issueUrl={answer.issueUrl} />,
      };
    default: {
      // The issue's routine fires are its state, on the badge line; only Retry is a control.
      const issueWake = wake === undefined || row.wake === undefined || row.wake === null ? null : { ...wake, issue: row.wake };
      return {
        status: (
          <>
            <AnswerStateBadge state={answer.kind} copy={copy} />
            {issueWake === null ? null : <IssueFireBadges wake={issueWake.issue} copy={issueWake.copy} formatTime={issueWake.formatTime} />}
          </>
        ),
        form: null,
        actions:
          issueWake === null || !issueWake.issue.canRetry ? null : (
            <RetryWakeForm wake={issueWake.issue} copy={issueWake.copy} name={row.projectName} retryAction={issueWake.retryAction} />
          ),
        facts: (
          <AnswerFacts
            copy={copy}
            answerLabel={getAnswerLabel(copy, entry.kind, answer.answer)}
            issueNumber={answer.issueNumber}
            issueUrl={answer.issueUrl}
            answeredBy={answer.answeredBy}
          />
        ),
      };
    }
  }
}

function getAnswerMeanings(copy: InboxRowProps["copy"], kind: InboxRowData["entry"]["kind"]): readonly string[] {
  const yes = kind === "step" || kind === "secret" ? copy.answerMeanings.done : copy.answerMeanings.yes;
  return [yes, copy.answerMeanings.no, copy.answerMeanings.later];
}

const DIALOG_SECTION = "grid gap-1.5";
const DIALOG_HEADING = "text-small font-semibold";

export function InboxRow(props: InboxRowProps) {
  const { row, copy, showProject = true, formatDay = (day: string) => day } = props;
  const { entry, previousAnswer } = row;
  const side = getAnswerSide(props);
  const text = row.answer.kind === "deferred" ? stripDeferralMarker(entry.text) : entry.text;
  const summary = getEntrySummary(text, entry.item);
  const age = describeAge(copy, row.ageDays);
  const added = entry.since === null ? age : fillMessage(copy.entryAge, { date: formatDay(entry.since.slice(0, 10)), age });
  const sourceFile = getSourceLabel(entry.source);
  const [, sourceSection] = entry.source.split("#");
  const itemLabel = entry.item ?? copy.kinds[entry.kind];
  const kindBadge = (
    <Badge variant="tag" color={KIND_COLORS[entry.kind]}>
      {copy.kinds[entry.kind]}
    </Badge>
  );
  const changed =
    previousAnswer === null ? null : (
      <div className="flex flex-wrap items-center gap-2">
        <Status color="orange" icon={History}>
          <a href={previousAnswer.issueUrl} className="underline underline-offset-2" rel="noreferrer" target="_blank">
            {fillMessage(copy.changedSince, { answer: getAnswerLabel(copy, entry.kind, previousAnswer.answer), number: previousAnswer.issueNumber })}
          </a>
        </Status>
      </div>
    );
  const facts = (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-small text-muted-foreground">
      {showProject ? (
        <AppLink href={`/projects/${row.projectName}`} title={copy.project} className="font-medium text-foreground hover:underline">
          {row.projectName}
        </AppLink>
      ) : null}
      {kindBadge}
      <span>{entry.since === null ? age : fillMessage(copy.entryAdded, { date: added })}</span>
      <span aria-hidden="true">·</span>
      <span title={row.sourceTitle === null ? entry.source : `${row.sourceTitle} (${entry.source})`} className="min-w-0 truncate">
        {fillMessage(copy.fromSource, { file: sourceFile })}
      </span>
    </div>
  );
  const where: readonly (readonly [string, ReactNode])[] = [
    [
      copy.dialogProject,
      <AppLink key="project" href={`/projects/${row.projectName}`} className="font-medium hover:underline">
        {row.projectName}
      </AppLink>,
    ],
    ...(row.sourceTitle === null ? [] : [[copy.dialogRoadmap, row.sourceTitle] as const]),
    [copy.dialogFile, <span key="file" className="break-all font-mono text-code">{sourceSection === undefined ? entry.source : `${entry.source.split("#")[0] ?? ""} › ${sourceSection}`}</span>],
    ...(summary.origin === null ? [] : [[copy.dialogOrigin, summary.origin] as const]),
    [copy.dialogAdded, added],
  ];
  return (
    <InboxEntryDialog
      entryKey={`${row.projectKey}:${entry.id}`}
      openLabel={fillMessage(copy.entryOpen, { item: `${itemLabel}: ${summary.title}` })}
      title={
        <span className="line-clamp-2 break-words">
          {entry.item === null ? null : <span className="font-semibold">{`${entry.item} · `}</span>}
          <InlineMarkdown text={summary.title} />
        </span>
      }
      status={side.status}
      detailsLabel={side.form === null ? null : copy.details}
      actions={side.actions === null ? undefined : side.actions}
      details={
        <>
          {facts}
          {side.facts}
          {changed}
        </>
      }
      closeLabel={copy.closeDialog}
      dialogTitle={
        <>
          {entry.item === null ? null : `${entry.item} · `}
          <InlineMarkdown text={summary.title} />
        </>
      }
      dialogDescription={
        <span className="flex flex-wrap items-center gap-2">
          {kindBadge}
          <span>{copy.kindHints[entry.kind]}</span>
        </span>
      }
      dialogBody={
        <div className="grid min-w-0 gap-4 text-small" data-entry-body="">
          <section className={DIALOG_SECTION}>
            <h3 className={DIALOG_HEADING}>{copy.dialogWhat}</h3>
            <p className="break-words whitespace-pre-line">
              <InlineMarkdown text={summary.body} />
            </p>
            <p className="text-muted-foreground">{copy.dialogOriginalText}</p>
            {entry.kind === "secret" ? <p className="text-muted-foreground">{copy.secretHint}</p> : null}
          </section>
          <section className={DIALOG_SECTION}>
            <h3 className={DIALOG_HEADING}>{copy.dialogWhere}</h3>
            <dl className="grid grid-cols-1 gap-x-4 gap-y-1 md:grid-cols-[max-content_1fr]">
              {where.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {side.form === null ? (
            <section className={DIALOG_SECTION}>
              {side.status}
              {side.facts}
              {changed}
            </section>
          ) : (
            <section className={DIALOG_SECTION}>
              <h3 className={DIALOG_HEADING}>{copy.dialogAnswers}</h3>
              <ul className="grid gap-1">
                {getAnswerMeanings(copy, entry.kind).map((meaning) => (
                  <li key={meaning}>{meaning}</li>
                ))}
              </ul>
              <p className="text-muted-foreground">{fillMessage(copy.answerBecomesIssue, { project: row.projectName })}</p>
              {changed}
              {side.form}
            </section>
          )}
        </div>
      }
    />
  );
}
