// The blocks of a project's history (FR-11), one per tab (CT-21): CI runs, quality-review runs, merges, releases and the
// doctor's findings. Each row is the theme's list row (CT-19, CT-26): what it is on the left (a run, merge or release opens on
// the forge with the GitHub mark), its state as a result badge on top of the right column. Every run, the doctor's included, is the shared
// `RunRow`: the row itself opens the run, so no tab has a loose "Open the run" link. A block whose read failed says why in its own
// tab; the others render as usual. An empty block says so in one line.
import { getForgeRowLink } from "../../shell/forge-row-link.tsx";
import { RunRow } from "../../shell/run-row.tsx";
import { List, ListEntry, ListItem, Status } from "@softure-ai/theme-notion";
import { CircleX, GitMerge, Tag, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { fillMessage, type AppMessages } from "../../../messages/index.ts";
import type { ForgeMerge } from "../../forge/merges.ts";
import type { ForgeReleaseEntry } from "../../forge/releases.ts";
import type { RunResult } from "../../forge/runs.ts";
import { ResultBadge } from "@softure-ai/theme-notion";
import { ExternalAnchor, Muted, Section } from "../project-page-sections.tsx";
import type { DoctorFindings, HistoryBlock, HistoryRun, HistoryRuns } from "./build-history.ts";


type Copy = AppMessages["projectHistory"];
type FormatTime = (date: Date) => string;
type Failed = Extract<HistoryBlock<unknown>, { status: "failed" }>;

function formatIso(iso: string, formatTime: FormatTime): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : formatTime(date);
}

function describePermission(failure: Failed, copy: Copy): string | null {
  if (failure.permission === null) {
    return null;
  }
  return failure.permission.startsWith("checks") ? copy.checksPermission : fillMessage(copy.needsPermission, { permission: failure.permission });
}

function BlockFailure({ failure, copy }: { readonly failure: Failed; readonly copy: Copy }) {
  const permission = describePermission(failure, copy);
  return (
    <div role="alert" className="grid gap-1 rounded-md border border-border p-3" data-block-failure={failure.reason}>
      <Status color="orange" icon={TriangleAlert}>
        {copy.blockFailed}
      </Status>
      <Muted>{copy.reasons[failure.reason]}</Muted>
      {permission === null ? null : <Muted>{permission}</Muted>}
    </div>
  );
}

function Block<T>({ block, copy, children }: { readonly block: HistoryBlock<T>; readonly copy: Copy; readonly children: (value: T) => ReactNode }) {
  return block.status === "failed" ? <BlockFailure failure={block} copy={copy} /> : children(block.value);
}

function RowList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <List aria-label={label} density="roomy" className="border-y border-border">
      {children}
    </List>
  );
}

function MergeRow({ merge, copy, forgeHint, formatTime }: { readonly merge: ForgeMerge; readonly copy: Copy; readonly forgeHint: string; readonly formatTime: FormatTime }) {
  return (
    <ListItem>
      <ListEntry
        title={`#${String(merge.number)} ${merge.title}`}
        {...getForgeRowLink(merge.url, forgeHint)}
        data-merge={String(merge.number)}
        status={
          <ResultBadge tone="success" icon={GitMerge} data-merge-state="merged">
            {copy.mergedState}
          </ResultBadge>
        }
        details={
          // The badge says "Merged": the line gives only when and by whom (CT-24).
          <span className="text-small text-muted-foreground">
            {formatIso(merge.mergedAt, formatTime)}
            {merge.author === null ? null : ` · ${fillMessage(copy.byAuthor, { author: merge.author })}`}
          </span>
        }
      />
    </ListItem>
  );
}

export function MergesSection({ block, copy, forgeHint, formatTime }: { readonly block: HistoryBlock<readonly ForgeMerge[]>; readonly copy: Copy; readonly forgeHint: string; readonly formatTime: FormatTime }) {
  return (
    <Section id="recent-merges" title={copy.mergesTitle}>
      <Block block={block} copy={copy}>
        {(merges) =>
          merges.length === 0 ? (
            <Muted>{copy.noMerges}</Muted>
          ) : (
            <RowList label={copy.mergesLabel}>
              {merges.map((merge) => (
                <MergeRow key={merge.number} merge={merge} copy={copy} forgeHint={forgeHint} formatTime={formatTime} />
              ))}
            </RowList>
          )
        }
      </Block>
    </Section>
  );
}

function ReleaseRow({ release, copy, forgeHint, formatTime }: { readonly release: ForgeReleaseEntry; readonly copy: Copy; readonly forgeHint: string; readonly formatTime: FormatTime }) {
  return (
    <ListItem>
      <ListEntry
        title={<span className="break-all">{release.version}</span>}
        {...getForgeRowLink(release.url, forgeHint)}
        data-release={release.version}
        status={
          // A published release is done; a prerelease is not final yet, so it reads as pending.
          <ResultBadge tone={release.isPrerelease ? "muted" : "success"} icon={Tag} data-release-state={release.isPrerelease ? "prerelease" : "published"}>
            {release.isPrerelease ? copy.prerelease : copy.publishedState}
          </ResultBadge>
        }
        details={
          <>
            {release.title === null || release.title === release.version ? null : <p className="min-w-0 break-words">{release.title}</p>}
            {/* The badge says "Published" or "Prerelease": the line gives only when (CT-24). */}
            <span className="text-small text-muted-foreground">{formatIso(release.publishedAt, formatTime)}</span>
          </>
        }
      />
    </ListItem>
  );
}

export function ReleasesSection({ block, copy, forgeHint, formatTime }: { readonly block: HistoryBlock<readonly ForgeReleaseEntry[]>; readonly copy: Copy; readonly forgeHint: string; readonly formatTime: FormatTime }) {
  return (
    <Section id="releases" title={copy.releasesTitle}>
      <Block block={block} copy={copy}>
        {(releases) =>
          releases.length === 0 ? (
            <Muted>{copy.noReleases}</Muted>
          ) : (
            <RowList label={copy.releasesLabel}>
              {releases.map((release) => (
                <ReleaseRow key={release.version} release={release} copy={copy} forgeHint={forgeHint} formatTime={formatTime} />
              ))}
            </RowList>
          )
        }
      </Block>
    </Section>
  );
}

function RunList({ label, empty, runs, copy, forgeHint, formatTime }: {
  readonly label: string;
  readonly empty: string;
  readonly runs: readonly HistoryRun[];
  readonly copy: Copy;
  readonly forgeHint: string;
  readonly formatTime: FormatTime;
}) {
  return runs.length === 0 ? (
    <Muted>{empty}</Muted>
  ) : (
    <RowList label={label}>
      {runs.map((run) => (
        <RunRow
          key={run.url}
          title={<span className="font-normal">{fillMessage(copy.runStarted, { time: formatIso(run.createdAt, formatTime) })}</span>}
          url={run.url}
          result={run.result}
          resultLabel={copy.runResults[run.result]}
          forgeHint={forgeHint}
          rowData={{ "data-run": run.result }}
          badgeData={{ "data-run-result": run.result }}
        />
      ))}
    </RowList>
  );
}

function CiSource({ source, copy }: { readonly source: HistoryRuns["ciPullRequest"]; readonly copy: Copy }) {
  return source === null ? null : (
    <p className="text-small text-muted-foreground" data-ci-source={source.number}>
      <ExternalAnchor href={source.url}>{fillMessage(copy.ciFromPullRequest, { number: source.number })}</ExternalAnchor>
    </p>
  );
}

export function CiSection({ block, copy, forgeHint, formatTime }: { readonly block: HistoryBlock<HistoryRuns>; readonly copy: Copy; readonly forgeHint: string; readonly formatTime: FormatTime }) {
  return (
    <Section id="ci-runs" title={copy.ciHeading}>
      <Block block={block} copy={copy}>
        {(runs) => (
          <>
            <CiSource source={runs.ciPullRequest} copy={copy} />
            <RunList label={copy.ciLabel} empty={copy.noCiRuns} runs={runs.ci} copy={copy} forgeHint={forgeHint} formatTime={formatTime} />
          </>
        )}
      </Block>
    </Section>
  );
}

export function QualityReviewSection({ block, copy, forgeHint, formatTime }: { readonly block: HistoryBlock<HistoryRuns>; readonly copy: Copy; readonly forgeHint: string; readonly formatTime: FormatTime }) {
  return (
    <Section id="quality-review-runs" title={copy.qualityReviewHeading}>
      <Block block={block} copy={copy}>
        {(runs) => <RunList label={copy.qualityReviewLabel} empty={copy.noQualityReviewRuns} runs={runs.qualityReview} copy={copy} forgeHint={forgeHint} formatTime={formatTime} />}
      </Block>
    </Section>
  );
}

/** A doctor's state read as a run's result, so its row looks like every CI run. */
const DOCTOR_RESULTS: Readonly<Record<Exclude<DoctorFindings["kind"], "missing">, RunResult>> = {
  ok: "passed",
  pending: "running",
  failing: "failed",
};

function DoctorBody({ doctor, copy, forgeHint }: { readonly doctor: DoctorFindings; readonly copy: Copy; readonly forgeHint: string }) {
  if (doctor.kind === "missing") {
    return <Muted>{copy.doctorMissing}</Muted>;
  }
  const result = DOCTOR_RESULTS[doctor.kind];
  const run = (
    <RowList label={copy.doctorRunLabel}>
      <RunRow
        title={<span className="font-normal">{copy.doctorRunTitle}</span>}
        url={doctor.url}
        result={result}
        resultLabel={copy.runResults[result]}
        forgeHint={forgeHint}
        rowData={{ "data-doctor-run": doctor.kind }}
        badgeData={{ "data-doctor-state": doctor.kind }}
      />
    </RowList>
  );
  if (doctor.kind !== "failing") {
    return run;
  }
  const more = doctor.total === null ? 0 : doctor.total - doctor.findings.length;
  return (
    <div className="grid gap-4">
      {run}
      {doctor.findings.length === 0 ? (
        <Muted>{copy.doctorNoFindings}</Muted>
      ) : (
        <RowList label={copy.findingsLabel}>
          {doctor.findings.map((finding, index) => (
            <ListItem key={`${finding.code}-${String(index)}`}>
              <ListEntry
                title={finding.file === null ? finding.code : <code className="break-all text-small">{finding.file}</code>}
                data-finding={finding.code}
                status={
                  <ResultBadge tone="danger" icon={CircleX} data-finding-code={finding.code}>
                    {finding.code}
                  </ResultBadge>
                }
                details={finding.message === null ? undefined : <p className="min-w-0 break-words text-small">{finding.message}</p>}
              />
            </ListItem>
          ))}
        </RowList>
      )}
      {more > 0 ? <Muted>{fillMessage(copy.moreFindings, { count: more })}</Muted> : null}
    </div>
  );
}

export function DoctorSection({ block, copy, forgeHint }: { readonly block: HistoryBlock<DoctorFindings>; readonly copy: Copy; readonly forgeHint: string }) {
  return (
    <Section id="doctor-findings" title={copy.doctorTitle}>
      <Block block={block} copy={copy}>
        {(doctor) => <DoctorBody doctor={doctor} copy={copy} forgeHint={forgeHint} />}
      </Block>
    </Section>
  );
}
