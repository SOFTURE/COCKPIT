// The Deploys page's list (CT-2) in the theme's list row (CT-19, CT-26): per app (the row opens its project) its last deploy's
// result on top of the right column; on the left its last release, its version in production, the time of its last
// deploy, the changes merged since that release, and the required secrets added since the version in production. An
// app with new required secrets is marked: its deploy will stop at the secret check. Secret values are never readable,
// so the page asks to check each name is set, never says it is missing. Lines with their own links or "?" sit above
// the row's link. The apps sit in the owner's project groups, as on the Projects page (CT-35); a group with no app
// that has a deploy source gets no section. An app a hosting platform deploys (no deploy workflow) shows the
// platform's name instead of the release, the commit live in production, and no release or secrets lines.
import { AppLink } from "../../shell/app-link.tsx";
import { Badge, ListEntry, ListItem } from "@softure-ai/theme-notion";
import { TriangleAlert } from "lucide-react";
import { useId } from "react";
import { LabelWithHelp } from "../../shell/field-help.tsx";
import { fillMessage, type AppMessages } from "../../../messages/index.ts";
import { ResultBadge } from "@softure-ai/theme-notion";
import { getDeployResultTone } from "../../status/state-colors.ts";
import { groupProjects, type GroupRef } from "../../projects/group-projects.ts";
import { ProjectGroupSections } from "../../projects/project-group-sections.tsx";
import type { DeployState, ShownDeployState } from "./deploy-state.ts";
import type { ReleaseFreshness } from "./freshness-state.ts";
import { countUnreleasedChanges, type ChangeCount } from "./unreleased-view.ts";
import { hasNewSecrets, type DeployRow } from "./deploys-view.ts";
import { OutboundLink } from "../../shell/outbound-link.tsx";

interface ListCopy {
  readonly deploys: AppMessages["deploys"];
  readonly deploy: AppMessages["deploy"];
  readonly sections: AppMessages["projectGroupSections"];
}

interface ListProps {
  readonly rows: readonly DeployRow[];
  readonly groups: readonly GroupRef[];
  readonly collator: Intl.Collator;
  readonly copy: ListCopy;
  readonly formatTime: (date: Date) => string;
}

type Waiting = NonNullable<DeployState["waiting"]>;

function LastResult({ state, copy }: { readonly state: ShownDeployState; readonly copy: ListCopy }) {
  const last = state.last;
  const result = last.result === "failed" && last.failedStep !== null ? fillMessage(copy.deploy.failedAt, { step: last.failedStep }) : copy.deploy.results[last.result];
  return (
    <ResultBadge tone={getDeployResultTone(last.result)} data-deploy-result={last.result}>
      {result}
    </ResultBadge>
  );
}

function SourceBadge({ state, copy }: { readonly state: ShownDeployState; readonly copy: ListCopy }) {
  if (state.platform !== undefined) {
    // A hosting platform deploys every push: its name stands where an app's last release would.
    const name = state.platform.name;
    return (
      <Badge variant="tag" color="gray" className="max-w-full truncate" data-deploy-platform={name ?? "unnamed"}>
        {name === null ? copy.deploys.platformUnnamed : fillMessage(copy.deploys.platform, { platform: name })}
      </Badge>
    );
  }
  const release = state.waiting?.release ?? null;
  return (
    <Badge variant="tag" color="gray" className="max-w-full truncate" data-deploy-release={release ?? "none"}>
      {release === null ? copy.deploys.noRelease : fillMessage(copy.deploys.lastRelease, { tag: release })}
    </Badge>
  );
}

function Versions({ state, copy, formatTime }: { readonly state: ShownDeployState; readonly copy: ListCopy; readonly formatTime: (date: Date) => string }) {
  const last = state.last;
  return (
    <div className="relative flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <SourceBadge state={state} copy={copy} />
      <Badge variant="tag" color={state.production === null ? "gray" : "green"} className="max-w-full truncate" data-deploy-production={state.production === null ? "unknown" : "known"}>
        {state.production === null ? copy.deploys.productionUnknown : fillMessage(copy.deploys.production, { version: state.production.version })}
      </Badge>
      <OutboundLink href={last.url} className="text-small text-muted-foreground">
        {fillMessage(copy.deploys.lastDeployAt, { time: formatTime(new Date(last.at)) })}
      </OutboundLink>
    </div>
  );
}

/** The count the overview says (RF-3); a read stored before RF-1 has only the pull requests. */
function countMerged(waiting: Waiting, freshness: ReleaseFreshness | undefined): ChangeCount | null {
  if (freshness?.release.kind !== "published") {
    return waiting.merged;
  }
  const { pullRequests, packages } = freshness.release.unreleased;
  return countUnreleasedChanges({ prs: pullRequests?.count ?? null, isLowerBound: pullRequests?.isLowerBound ?? false, packages });
}

function Merged({ waiting, freshness, copy }: { readonly waiting: Waiting; readonly freshness: ReleaseFreshness | undefined; readonly copy: ListCopy }) {
  if (waiting.release === null) {
    return null;
  }
  const merged = countMerged(waiting, freshness);
  if (merged === null) {
    return <p className="text-small text-muted-foreground" data-deploy-merged="unknown">{copy.deploys.mergedUnknown}</p>;
  }
  const message = merged.isLowerBound ? copy.deploys.mergedAtLeast : copy.deploys.merged;
  return (
    <p className="text-small" data-deploy-merged={merged.count}>
      {fillMessage(message, { tag: waiting.release, count: merged.count })}
    </p>
  );
}

function Secrets({ waiting, copy }: { readonly waiting: Waiting; readonly copy: ListCopy }) {
  const hintId = useId();
  if (waiting.secrets === null) {
    return <p className="text-small text-muted-foreground" data-deploy-secrets="unknown">{copy.deploys.secretsUnknown}</p>;
  }
  const { since, added } = waiting.secrets;
  if (added.length === 0) {
    return <p className="text-small text-muted-foreground" data-deploy-secrets="none">{fillMessage(copy.deploys.secretsNone, { tag: since })}</p>;
  }
  return (
    <div className="relative grid gap-1" data-deploy-secrets="added">
      <LabelWithHelp
        id={hintId}
        label={fillMessage(copy.deploys.fieldHelpLabel, { field: copy.deploys.secretsWarning })}
        text={fillMessage(copy.deploys.secretsHint, { tag: since })}
      >
        <Badge variant="tag" color="red" className="gap-1">
          <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
          {copy.deploys.secretsWarning}
        </Badge>
      </LabelWithHelp>
      <ul aria-label={copy.deploys.secretsLabel} aria-describedby={hintId} className="flex min-w-0 flex-wrap gap-2">
        {added.map((name) => (
          <li key={name}>
            <code className="break-all rounded-sm bg-muted px-1.5 py-0.5 text-small">{name}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ row, copy, formatTime }: { readonly row: DeployRow; readonly copy: ListCopy; readonly formatTime: (date: Date) => string }) {
  const data = { "data-project": row.fullName, "data-deploy-blocked": hasNewSecrets(row) ? "true" : "false" };
  if (row.deploy.kind === "unknown") {
    return (
      <ListItem>
        <ListEntry
          title={row.fullName}
          href={`/projects/${row.fullName}`}
          linkComponent={AppLink}
          {...data}
          status={
            <ResultBadge tone="muted" data-deploy-production="unknown">
              {copy.deploys.unknown}
            </ResultBadge>
          }
          details={<p className="text-small text-muted-foreground">{copy.deploy.unknownReasons[row.deploy.reason]}</p>}
        />
      </ListItem>
    );
  }
  const { state } = row.deploy;
  return (
    <ListItem>
      <ListEntry
        title={row.fullName}
        href={`/projects/${row.fullName}`}
        linkComponent={AppLink}
        {...data}
        status={<LastResult state={state} copy={copy} />}
        details={
          <>
            <Versions state={state} copy={copy} formatTime={formatTime} />
            {state.platform !== undefined ? null : state.waiting === undefined || state.waiting === null ? (
              <p className="text-small text-muted-foreground">{copy.deploys.notReadYet}</p>
            ) : (
              <>
                <Merged waiting={state.waiting} freshness={state.freshness} copy={copy} />
                <Secrets waiting={state.waiting} copy={copy} />
              </>
            )}
          </>
        }
      />
    </ListItem>
  );
}

export function DeploysList({ rows, groups, collator, copy, formatTime }: ListProps) {
  return (
    <ProjectGroupSections
      sections={groupProjects(rows, groups, { collator })}
      copy={copy.sections}
      listLabel={copy.deploys.listLabel}
      getKey={(row) => row.key}
      renderRow={(row) => <Row row={row} copy={copy} formatTime={formatTime} />}
    />
  );
}
