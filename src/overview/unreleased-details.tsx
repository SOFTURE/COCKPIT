// The opened row's release facts (RF-3), right after its release: the last deploy, what is merged but not released,
// the package versions that wait, and why the release is worth ordering. A fact nobody could read says so.
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { ReleaseFreshness, UnreleasedPackage } from "../adapters/deploy/freshness-state.ts";
import type { ToneDetailRow } from "../shell/fold-list-row.tsx";
import { getDeployResultTone } from "../status/state-colors.ts";
import type { OverviewRow } from "./build-overview.ts";

type Labels = AppMessages["overview"]["details"];
type FormatTime = (date: Date) => string;

export interface UnreleasedDetailsCopy {
  readonly copy: AppMessages["overview"];
  readonly deployCopy: AppMessages["deploy"];
}

function describeLastDeploy(labels: Labels, results: AppMessages["deploy"]["results"], freshness: ReleaseFreshness | null, formatTime: FormatTime): Pick<ToneDetailRow, "value" | "tone"> {
  if (freshness === null) {
    return { value: labels.unknown, tone: "muted" };
  }
  const { lastDeploy } = freshness;
  if (lastDeploy === null) {
    return { value: labels.lastDeployNone, tone: "muted" };
  }
  const at = new Date(lastDeploy.at);
  const result = results[lastDeploy.result];
  return { value: Number.isNaN(at.getTime()) ? result : `${formatTime(at)} · ${result}`, tone: getDeployResultTone(lastDeploy.result) };
}

function describePart(labels: Labels, count: number | null, isLowerBound: boolean): string {
  if (count === null) {
    return labels.unreleasedUnknown;
  }
  return isLowerBound ? fillMessage(labels.unreleasedAtLeast, { count }) : String(count);
}

function describePackage(labels: Labels, { name, released, current }: UnreleasedPackage): string {
  if (released === null) {
    return fillMessage(labels.packageAdded, { name, current: current ?? labels.unreleasedUnknown });
  }
  return current === null ? fillMessage(labels.packageRemoved, { name, released }) : fillMessage(labels.packageBumped, { name, released, current });
}

function PackageList({ labels, packages }: { readonly labels: Labels; readonly packages: readonly UnreleasedPackage[] }) {
  return (
    <span className="grid gap-0.5">
      {packages.map((bumped) => (
        <span key={bumped.name} data-unreleased-package={bumped.name}>
          {describePackage(labels, bumped)}
        </span>
      ))}
    </span>
  );
}

function buildWaitingRows(labels: Labels, { freshness, unreleased }: OverviewRow): ToneDetailRow[] {
  if (freshness?.autoDeploy === true) {
    return [{ key: "unreleased", label: labels.unreleased, value: labels.unreleasedAutoDeploy }];
  }
  if (freshness?.release.kind === "none") {
    // Without a release there is nothing to count from; the release row already says there is none.
    return [];
  }
  if (unreleased === null) {
    return [{ key: "unreleased", label: labels.unreleased, value: labels.unknown, tone: "muted" }];
  }
  const { prs, isLowerBound, items, isItemsLowerBound, packages } = unreleased;
  return [
    {
      key: "unreleased",
      label: labels.unreleased,
      value: fillMessage(labels.unreleasedValue, { prs: describePart(labels, prs, isLowerBound), items: describePart(labels, items, isItemsLowerBound) }),
    },
    packages === null
      ? { key: "unreleased-packages", label: labels.unreleasedPackages, value: labels.unknown, tone: "muted" }
      : {
          key: "unreleased-packages",
          label: labels.unreleasedPackages,
          value: packages.length === 0 ? labels.unreleasedPackagesNone : <PackageList labels={labels} packages={packages} />,
        },
  ];
}

export function buildUnreleasedDetails(row: OverviewRow, { copy, deployCopy }: UnreleasedDetailsCopy, formatTime: FormatTime): ToneDetailRow[] {
  const labels = copy.details;
  const reasons = row.releaseDueReasons.map((reason) => labels.releaseDueReasons[reason]);
  return [
    { key: "last-deploy", label: labels.lastDeploy, ...describeLastDeploy(labels, deployCopy.results, row.freshness, formatTime) },
    ...buildWaitingRows(labels, row),
    ...(row.releaseDue ? [{ key: "release-due", label: labels.releaseDue, value: reasons.length === 0 ? labels.releaseDueByAge : reasons.join(", "), tone: "warning" as const }] : []),
  ];
}
