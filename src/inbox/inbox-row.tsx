// One inbox entry as a compact row (CT-19, CT-26, readable inbox): the item and a short title, one quiet line of facts
// (project, kind, added date and age, source roadmap), and once answered a second line with the answer's issue and who
// answered (CT-24); on top of the right column its answer state and the issue's routine fires, under it "Details and
// answer" or Retry. The title and that button open a dialog with the whole entry, where it comes from, what each answer
// does, and the answer buttons. `data-entry` names the project and the id, because entry ids repeat across projects.
import { Badge, Status } from "@softure-ai/theme-notion";
import { History, KeyRound } from "lucide-react";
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
import { getEntryItems } from "./same-steps.ts";
import { getEntrySummary } from "./entry-summary.ts";
import { InboxEntryDialog } from "./inbox-entry-dialog.tsx";
import { OutboundLink } from "../shell/outbound-link.tsx";
import { isKeptAfter } from "../state/kept-entries.ts";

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
      sameStepIds={(row.sameSteps ?? []).map((same) => same.id)}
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

/**
 * Each answer's name and what it starts, in the order of the answer buttons: the project's own sentence for this entry
 * (state schema 3 `answers`) when it writes one, else COCKPIT's general meaning of that answer.
 */
export function getAnswerMeanings(copy: InboxRowProps["copy"], entry: InboxRowData["entry"]): readonly (readonly [string, string])[] {
  const { kind } = entry;
  const own = entry.answers ?? {};
  const pick = (value: string | undefined, fallback: string) => (value === undefined || value.trim() === "" ? fallback : value);
  const isDone = kind === "step" || kind === "secret";
  const yes = isDone ? pick(own.done ?? own.yes, copy.answerMeanings.done) : pick(own.yes ?? own.done, copy.answerMeanings.yes);
  return [
    [getAnswerLabel(copy, kind, "yes"), yes],
    [getAnswerLabel(copy, kind, "no"), pick(own.no, isKeptAfter(entry.source, "no") ? copy.answerMeanings.kept : copy.answerMeanings.no)],
    [getAnswerLabel(copy, kind, "later"), pick(own.later, isKeptAfter(entry.source, "later") ? copy.answerMeanings.kept : copy.answerMeanings.later)],
  ];
}

const DIALOG_SECTION = "grid gap-2";
const DIALOG_HEADING = "text-ui font-semibold";
const DEFINITION_LIST = "grid grid-cols-1 gap-x-4 gap-y-1.5 text-small md:grid-cols-[max-content_1fr]";

export function InboxRow(props: InboxRowProps) {
  const { row, copy, showProject = true, formatDay = (day: string) => day } = props;
  const { entry, previousAnswer } = row;
  const side = getAnswerSide(props);
  const text = row.answer.kind === "deferred" ? stripDeferralMarker(entry.text) : entry.text;
  const summary = getEntrySummary(text, entry.item, entry);
  const age = describeAge(copy, row.ageDays);
  const added = entry.since === null ? age : fillMessage(copy.entryAge, { date: formatDay(entry.since.slice(0, 10)), age });
  const sourceFile = getSourceLabel(entry.source);
  const [, sourceSection] = entry.source.split("#");
  const items = getEntryItems([entry, ...(row.sameSteps ?? [])]);
  const itemList = items.length === 0 ? null : items.join(", ");
  const itemLabel = itemList ?? copy.kinds[entry.kind];
  const kindBadge = (
    <Badge variant="tag" color={KIND_COLORS[entry.kind]}>
      {copy.kinds[entry.kind]}
    </Badge>
  );
  const changed =
    previousAnswer === null ? null : (
      <div className="flex flex-wrap items-center gap-2">
        <Status color="orange" icon={History}>
          <OutboundLink href={previousAnswer.issueUrl}>
            {fillMessage(copy.changedSince, { answer: getAnswerLabel(copy, entry.kind, previousAnswer.answer), number: previousAnswer.issueNumber })}
          </OutboundLink>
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
          {itemList === null ? null : <span className="font-semibold">{`${itemList} · `}</span>}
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
      dialogFacts={
        <>
          {itemList === null ? null : <span className="font-semibold text-foreground">{itemList}</span>}
          {kindBadge}
          {showProject ? <span className="min-w-0 truncate">{row.projectName}</span> : null}
        </>
      }
      dialogTitle={<InlineMarkdown text={summary.title} />}
      dialogDescription={copy.kindHints[entry.kind]}
      dialogBody={
        <>
          <section className={DIALOG_SECTION} data-entry-what="">
            <h3 className={DIALOG_HEADING}>{copy.dialogWhat}</h3>
            {summary.steps === null ? (
              <p className="break-words whitespace-pre-line">
                <InlineMarkdown text={summary.body} />
              </p>
            ) : (
              <ol className="grid gap-2" data-entry-steps="">
                {summary.steps.map((step, index) => (
                  <li key={step} className="grid grid-cols-[1.5rem_1fr] items-baseline gap-2">
                    <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full bg-muted text-small font-semibold text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="min-w-0 break-words">
                      <InlineMarkdown text={step} />
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {summary.refs.length === 0 ? null : (
              <ul className="grid gap-1 text-small text-muted-foreground" data-entry-refs="">
                {summary.refs.map((ref) => (
                  <li key={`${ref.label}:${ref.path ?? ""}`} className="break-words">
                    {`${copy.dialogReference} `}
                    <span className="text-foreground">{ref.label}</span>
                    {ref.path === null ? null : <span className="font-mono text-code">{` (${ref.path})`}</span>}
                  </li>
                ))}
              </ul>
            )}
            {summary.refs.length > 0 || summary.reference === null ? null : (
              <p className="text-small text-muted-foreground" data-entry-reference="">
                {`${copy.dialogReference} `}
                <InlineMarkdown text={summary.reference} />
              </p>
            )}
            {entry.kind === "secret" ? (
              <p className="flex items-start gap-2 rounded-md bg-muted px-3 py-2 text-small" data-entry-secret-hint="">
                <KeyRound aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>{copy.secretHint}</span>
              </p>
            ) : null}
            <details className="text-small text-muted-foreground" data-entry-original="">
              <summary className="cursor-pointer select-none py-1 hover:text-foreground">{copy.dialogOriginal}</summary>
              <div className="grid gap-1.5 pt-1">
                <p className="break-words whitespace-pre-line text-foreground">
                  <InlineMarkdown text={text} />
                </p>
                <p>{copy.dialogOriginalText}</p>
              </div>
            </details>
          </section>
          {summary.why === null ? null : (
            <section className={DIALOG_SECTION} data-entry-why="">
              <h3 className={DIALOG_HEADING}>{copy.dialogWhy}</h3>
              <p className="break-words whitespace-pre-line">
                <InlineMarkdown text={summary.why} />
              </p>
            </section>
          )}
          <section className={DIALOG_SECTION}>
            <h3 className={DIALOG_HEADING}>{copy.dialogWhere}</h3>
            <dl className={DEFINITION_LIST}>
              {where.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {side.form === null ? null : (
            <section className={DIALOG_SECTION}>
              <h3 className={DIALOG_HEADING}>{copy.dialogAnswers}</h3>
              <dl className={DEFINITION_LIST} data-entry-answers="">
                {getAnswerMeanings(copy, entry).map(([label, meaning]) => (
                  <div key={label} className="contents">
                    <dt className="font-medium">{label}</dt>
                    <dd className="min-w-0 text-muted-foreground">{meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </>
      }
      dialogFooter={
        side.form === null ? (
          <div className="grid gap-2 text-small">
            {side.status === null ? null : <div className="flex flex-wrap items-center gap-2">{side.status}</div>}
            {side.facts}
            {changed}
          </div>
        ) : (
          <div className="grid gap-2">
            {changed}
            {side.form}
            {row.sameSteps === undefined ? null : <p className="text-small text-muted-foreground">{fillMessage(copy.answerCoversSame, { count: row.sameSteps.length + 1 })}</p>}
            <p className="text-small text-muted-foreground">{fillMessage(copy.answerBecomesIssue, { project: row.projectName })}</p>
          </div>
        )
      }
    />
  );
}
