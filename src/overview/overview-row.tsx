// One project of the overview as the app's folding row (`FoldListRow`, the owner's word 2026-12-01): closed, its name,
// why it is broken and one line of very short result badges whose colour says done or not; its status and any context
// drift on top of the right column, then the eye that opens the project. Opened, one table with every detail the badges
// leave out (FR-7): the roadmap and its progress, the numbers, the release, the doctor's codes, health, waking, the
// runs with their times and links, and when the state was read.
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { DriftChips } from "../drift/drift-flags.tsx";
import { getWakeTone } from "../routines/wake-chip.tsx";
import { describeHealth } from "../adapters/observability/health-chip.tsx";
import { CompactBadges, type CompactBadgeItem } from "../shell/compact-badges.tsx";
import { FoldListRow, type ToneDetailRow } from "../shell/fold-list-row.tsx";
import { ProjectStatusBadge } from "../status/project-status-badge.tsx";
import { getDoctorTone, getHealthTone } from "../status/state-colors.ts";
import type { OverviewDoctor, OverviewRow as OverviewRowData, OverviewRun } from "./build-overview.ts";
import { getReleaseBadge, getRoadmapBadge, getRunBadge, getRunBadgeTone, getWaitingBadge } from "./describe-overview-badges.ts";
import { describeDoctor, describeRelease, describeRoadmap, describeRun, describeRunSource, describeUnreleasedChanges } from "./describe-overview-row.ts";
import { buildUnreleasedDetails } from "./unreleased-details.tsx";
import { OutboundLink } from "../shell/outbound-link.tsx";

type Copy = AppMessages["overview"];
type FormatTime = (date: Date) => string;

const LINK_CLASS = "underline underline-offset-2";

export interface OverviewRowCopy {
  readonly copy: Copy;
  readonly healthCopy: AppMessages["health"];
  readonly wakeCopy: AppMessages["wake"];
  readonly driftCopy: AppMessages["drift"];
  readonly compactCopy: AppMessages["compactBadges"];
  readonly deployCopy: AppMessages["deploy"];
  /** The locale whose plural forms the counts take. */
  readonly locale: string;
}

function RunDetail({ copy, label, run, formatTime }: { readonly copy: Copy; readonly label: string; readonly run: OverviewRun; readonly formatTime: FormatTime }) {
  const text = describeRun(copy, label, run, formatTime);
  if (run.kind !== "run") {
    return text;
  }
  const source = describeRunSource(copy, run);
  return (
    <span>
      <OutboundLink href={run.url} className={LINK_CLASS}>
        {text}
      </OutboundLink>
      {run.pullRequest === null || source === null ? null : (
        <>
          {" · "}
          <OutboundLink href={run.pullRequest.url} className={LINK_CLASS} title={copy.runFromPullRequestHint}>
            {source}
          </OutboundLink>
        </>
      )}
    </span>
  );
}

function DoctorDetail({ copy, doctor }: { readonly copy: Copy; readonly doctor: OverviewDoctor }) {
  const { text, hint } = describeDoctor(copy, doctor);
  const url = "url" in doctor ? doctor.url : null;
  return (
    <span className="grid gap-0.5">
      {url === null ? (
        <span>{text}</span>
      ) : (
        <OutboundLink href={url} className={LINK_CLASS}>
          {text}
        </OutboundLink>
      )}
      {hint === undefined ? null : <span className="text-small text-muted-foreground">{hint}</span>}
    </span>
  );
}

/** The opened row's table: the full wording of every badge, with the run and doctor links, each state in its badge's tone. */
export function buildOverviewDetails(row: OverviewRowData, { copy, healthCopy, wakeCopy, deployCopy }: OverviewRowCopy, formatTime: FormatTime): ToneDetailRow[] {
  const labels = copy.details;
  const { numbers } = row;
  const roadmap = numbers?.activeRoadmap ?? null;
  const health = row.health.kind === "none" ? null : describeHealth(healthCopy, row.health);
  return [
    {
      key: "roadmap",
      label: labels.roadmap,
      value: numbers === null ? copy.noState : `${describeRoadmap(copy, roadmap)}${roadmap === null || roadmap.title === null ? "" : ` · ${roadmap.title}`}`,
      tone: numbers === null ? "muted" : getRoadmapBadge(copy, roadmap).tone,
    },
    { key: "queued", label: labels.queued, value: numbers === null ? null : String(numbers.queued) },
    { key: "open-changes", label: labels.openChanges, value: numbers === null ? null : String(numbers.openChanges) },
    {
      key: "waiting",
      label: labels.waiting,
      value: numbers === null ? null : fillMessage(labels.waitingValue, { waiting: numbers.waiting, unanswered: numbers.unanswered }),
      tone: numbers === null ? undefined : getWaitingBadge(copy, numbers).tone,
    },
    { key: "release", label: labels.release, value: describeRelease(copy, row.release), tone: getReleaseBadge(copy, row).tone },
    ...buildUnreleasedDetails(row, { copy, deployCopy }, formatTime),
    { key: "doctor", label: labels.doctor, value: <DoctorDetail copy={copy} doctor={row.doctor} />, tone: getDoctorTone(row.doctor) },
    {
      key: "health",
      label: labels.health,
      value: health === null ? null : `${health.text} · ${health.hint}`,
      tone: row.health.kind === "none" ? undefined : getHealthTone(row.health.kind),
    },
    { key: "wake", label: labels.wake, value: `${wakeCopy.states[row.wake]} · ${wakeCopy.hints[row.wake]}`, tone: getWakeTone(row.wake) },
    { key: "ci", label: labels.ci, value: <RunDetail copy={copy} label={copy.ci} run={row.ci} formatTime={formatTime} />, tone: getRunBadgeTone(row.ci) },
    {
      key: "quality-review",
      label: labels.qualityReview,
      value: <RunDetail copy={copy} label={copy.qualityReview} run={row.qualityReview} formatTime={formatTime} />,
      tone: getRunBadgeTone(row.qualityReview),
    },
    { key: "read", label: labels.read, value: row.readAt === null ? copy.neverRead : formatTime(row.readAt) },
  ];
}

/** The row's states as short badges, in their order: roadmap, waiting, release, doctor, health, wake, CI, quality review. */
export function getOverviewBadgeItems(row: OverviewRowData, { copy, healthCopy, wakeCopy }: OverviewRowCopy): CompactBadgeItem[] {
  const { numbers } = row;
  const doctor = describeDoctor(copy, row.doctor);
  const { state: releaseState, ...release } = getReleaseBadge(copy, row);
  const ci = getRunBadge(copy, copy.ci, row.ci);
  const qualityReview = getRunBadge(copy, copy.qualityReview, row.qualityReview);
  const health = row.health.kind === "none" ? null : describeHealth(healthCopy, row.health);
  const numberItems: CompactBadgeItem[] =
    numbers === null
      ? [{ key: "state", tone: "muted", text: copy.noState, attributes: { "data-state": "none" } }]
      : [
          { key: "roadmap", ...getRoadmapBadge(copy, numbers.activeRoadmap), attributes: { "data-roadmap": numbers.activeRoadmap === null ? "none" : "active" } },
          { key: "waiting", ...getWaitingBadge(copy, numbers), attributes: { "data-waiting": numbers.unanswered > 0 ? "unanswered" : "answered" } },
        ];
  return [
    ...numberItems,
    { key: "release", ...release, attributes: { "data-release": releaseState } },
    {
      key: "doctor",
      tone: getDoctorTone(row.doctor),
      text: row.doctor.kind === "missing" ? copy.doctorMissingShort : doctor.text,
      ...(doctor.hint === undefined ? {} : { title: doctor.hint }),
      attributes: { "data-doctor": row.doctor.kind },
    },
    ...(row.health.kind === "none" || health === null
      ? []
      : [{ key: "health", tone: getHealthTone(row.health.kind), text: health.text, title: health.hint, attributes: { "data-health": row.health.kind } }]),
    { key: "wake", tone: getWakeTone(row.wake), text: wakeCopy.states[row.wake], title: wakeCopy.hints[row.wake], attributes: { "data-wake": row.wake } },
    { key: "ci", ...ci, attributes: { "data-run-chip": runKey(row.ci) } },
    { key: "quality-review", ...qualityReview, attributes: { "data-run-chip": runKey(row.qualityReview) } },
  ];
}

function runKey(run: OverviewRun): string {
  return run.kind === "run" ? run.result : run.kind;
}

export function OverviewRow({
  row,
  copy,
  healthCopy,
  wakeCopy,
  driftCopy,
  compactCopy,
  deployCopy,
  locale,
  formatTime,
}: OverviewRowCopy & {
  readonly row: OverviewRowData;
  readonly formatTime: FormatTime;
}) {
  const unreleased = describeUnreleasedChanges(copy, locale, { autoDeploy: row.freshness?.autoDeploy, unreleased: row.unreleased });
  const all = { copy, healthCopy, wakeCopy, driftCopy, compactCopy, deployCopy, locale };
  return (
    <FoldListRow
      name={row.fullName}
      href={`/projects/${row.fullName}`}
      openLabel={fillMessage(copy.openProject, { project: row.fullName })}
      detailsLabel={fillMessage(copy.detailsLabel, { project: row.fullName })}
      details={buildOverviewDetails(row, all, formatTime)}
      attributes={{ "data-project": row.fullName }}
      status={
        <span className="flex flex-wrap items-center justify-end gap-2">
          <ProjectStatusBadge status={row.status} copy={copy} />
          <DriftChips drift={row.drift} copy={driftCopy} />
        </span>
      }
      notes={[
        ...row.brokenReasons.map((reason) => (
          <span key={reason} className="block text-small text-muted-foreground" data-broken-reason={reason}>
            {reason === "ci_failed" && row.ci.kind === "run" && row.ci.pullRequest !== null
              ? fillMessage(copy.ciFailedFromPullRequest, { number: row.ci.pullRequest.number })
              : copy.brokenReasons[reason]}
          </span>
        )),
        // Status, not a badge: the badges fold what is not a problem away, and the owner reads this to order a release.
        ...(unreleased === null
          ? []
          : [
              <span key="unreleased" className="block text-small text-muted-foreground" data-unreleased="">
                {unreleased}
              </span>,
            ]),
      ]}
      badges={<CompactBadges items={getOverviewBadgeItems(row, all)} copy={compactCopy} />}
    />
  );
}
