// One project of the overview as the app's folding row (`FoldListRow`, the owner's word 2026-12-01): closed, its name,
// why it is broken and one line of very short result badges whose colour says done or not; its status and any context
// drift on top of the right column, then the eye that opens the project. Opened, one table with every detail the badges
// leave out (FR-7): the roadmap and its progress, the numbers, the release, the doctor's codes, health, waking, the
// runs with their times and links, and when the state was read.
import { Badge, ResultBadge } from "@softure-ai/theme-notion";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import { DriftChips } from "../drift/drift-flags.tsx";
import { getWakeTone, WakeChip } from "../routines/wake-chip.tsx";
import { describeHealth, HealthChip } from "../adapters/observability/health-chip.tsx";
import { FoldListRow, type ToneDetailRow } from "../shell/fold-list-row.tsx";
import { ProjectStatusBadge } from "../status/project-status-badge.tsx";
import { getDoctorTone, getHealthTone } from "../status/state-colors.ts";
import type { OverviewDoctor, OverviewRow as OverviewRowData, OverviewRun } from "./build-overview.ts";
import { getReleaseBadge, getRoadmapBadge, getRunBadge, getRunBadgeTone, getWaitingBadge, type ShortBadge } from "./describe-overview-badges.ts";
import { describeDoctor, describeRelease, describeRoadmap, describeRun, describeRunSource } from "./describe-overview-row.ts";
import { OutboundLink } from "../shell/outbound-link.tsx";

type Copy = AppMessages["overview"];
type FormatTime = (date: Date) => string;

const LINK_CLASS = "underline underline-offset-2";

export interface OverviewRowCopy {
  readonly copy: Copy;
  readonly healthCopy: AppMessages["health"];
  readonly wakeCopy: AppMessages["wake"];
  readonly driftCopy: AppMessages["drift"];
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
export function buildOverviewDetails(row: OverviewRowData, { copy, healthCopy, wakeCopy }: OverviewRowCopy, formatTime: FormatTime): ToneDetailRow[] {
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
    { key: "release", label: labels.release, value: describeRelease(copy, row.release), tone: getReleaseBadge(copy, row.release).tone },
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

function ShortBadges({ row, copy, healthCopy, wakeCopy }: { readonly row: OverviewRowData } & OverviewRowCopy) {
  const { numbers } = row;
  const doctor = describeDoctor(copy, row.doctor);
  const ci = getRunBadge(copy, copy.ci, row.ci);
  const qualityReview = getRunBadge(copy, copy.qualityReview, row.qualityReview);
  return (
    <>
      {numbers === null ? (
        <Badge variant="tag" color="gray">
          {copy.noState}
        </Badge>
      ) : (
        <>
          <ResultBadge {...badgeProps(getRoadmapBadge(copy, numbers.activeRoadmap))} data-roadmap={numbers.activeRoadmap === null ? "none" : "active"} />
          <ResultBadge {...badgeProps(getWaitingBadge(copy, numbers))} data-waiting={numbers.unanswered > 0 ? "unanswered" : "answered"} />
        </>
      )}
      <ResultBadge {...badgeProps(getReleaseBadge(copy, row.release))} data-release={row.release === null ? "none" : "released"} />
      <ResultBadge tone={getDoctorTone(row.doctor)} title={doctor.hint} data-doctor={row.doctor.kind}>
        {row.doctor.kind === "missing" ? copy.doctorMissingShort : doctor.text}
      </ResultBadge>
      <HealthChip health={row.health} copy={healthCopy} />
      <WakeChip wake={row.wake} copy={wakeCopy} />
      <ResultBadge {...badgeProps(ci)} data-run-chip={runKey(row.ci)} />
      <ResultBadge {...badgeProps(qualityReview)} data-run-chip={runKey(row.qualityReview)} />
    </>
  );
}

function badgeProps(badge: ShortBadge) {
  return { tone: badge.tone, children: badge.text };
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
  formatTime,
}: OverviewRowCopy & {
  readonly row: OverviewRowData;
  readonly formatTime: FormatTime;
}) {
  const all = { copy, healthCopy, wakeCopy, driftCopy };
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
      notes={row.brokenReasons.map((reason) => (
        <span key={reason} className="block text-small text-muted-foreground" data-broken-reason={reason}>
          {reason === "ci_failed" && row.ci.kind === "run" && row.ci.pullRequest !== null
            ? fillMessage(copy.ciFailedFromPullRequest, { number: row.ci.pullRequest.number })
            : copy.brokenReasons[reason]}
        </span>
      ))}
      badges={<ShortBadges row={row} {...all} />}
    />
  );
}
