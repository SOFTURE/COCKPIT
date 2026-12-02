// A project's health as a result badge (FR-17, CT-19): healthy, unhealthy with the number of firing alerts (their titles
// in the hint), or unknown with the reason. A project without a health source shows nothing. On the Production tab the
// block also counts the project's log errors of the last 24 hours (GH-4), which never change the health itself.
import { fillMessage, type AppMessages } from "../../../messages/index.ts";
import { DetailTable, ResultBadge } from "@softure-ai/theme-notion";
import { ExternalLink } from "lucide-react";
import { getHealthTone, getLogErrorsTone } from "../../status/state-colors.ts";
import { NO_LOG_ERRORS, type LogErrorsView } from "../log-errors/log-errors-view.ts";
import type { HealthView } from "./health-view.ts";
import type { HealthOrigin } from "./project-health.ts";

type Copy = AppMessages["health"];
type LogErrorsCopy = AppMessages["logErrors"];

export function describeHealth(copy: Copy, health: Exclude<HealthView, { kind: "none" }>): { readonly text: string; readonly hint: string } {
  switch (health.kind) {
    case "healthy":
      return { text: copy.healthy, hint: fillMessage(copy.healthyHint, { count: health.rules }) };
    case "unhealthy":
      return {
        text: health.firing.length === 1 ? copy.unhealthyOne : fillMessage(copy.unhealthy, { count: health.firing.length }),
        hint: health.firing.join(", "),
      };
    case "unknown":
      return { text: copy.unknown, hint: copy.unknownReasons[health.reason] };
  }
}

export function HealthChip({ health, copy }: { readonly health: HealthView; readonly copy: Copy }) {
  if (health.kind === "none") {
    return null;
  }
  const { text, hint } = describeHealth(copy, health);
  return (
    <ResultBadge tone={getHealthTone(health.kind)} title={hint} data-health={health.kind}>
      {text}
    </ResultBadge>
  );
}

/** The folder and how it was found, in words (also on the project's Settings, GH-2). */
export function describeOrigin(copy: Copy, origin: HealthOrigin): string {
  switch (origin.source.kind) {
    case "set":
      return fillMessage(copy.sourceSet, { folder: origin.folderTitle });
    case "file":
      return fillMessage(copy.sourceFile, { folder: origin.folderTitle, path: origin.source.path });
    case "name":
      return fillMessage(copy.sourceName, { folder: origin.folderTitle });
  }
}

function ExternalGrafanaLink({ href, text, ...attributes }: { readonly href: string; readonly text: string } & Record<`data-${string}`, string>) {
  return (
    <a href={href} className="inline-flex shrink-0 items-center gap-1 text-small underline underline-offset-2" rel="noreferrer" target="_blank" {...attributes}>
      <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
      {text}
    </a>
  );
}

/** The health on one row (Health: Healthy): the badge with its hint beside it, wrapping under it on a narrow screen. */
function getHealthValue(health: Exclude<HealthView, { kind: "none" }>, copy: Copy) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <HealthChip health={health} copy={copy} />
      <span className="text-small text-muted-foreground">{describeHealth(copy, health).hint}</span>
    </span>
  );
}

/** Where the health was read (GH-1): the folder and how it was found, with a link to its alerts in Grafana. */
function getOriginValue(origin: HealthOrigin, copy: Copy) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <span data-health-source={origin.source.kind}>{describeOrigin(copy, origin)}</span>
      <ExternalGrafanaLink href={origin.alertsUrl} text={copy.alertsLink} data-health-alerts="" />
    </span>
  );
}

/** The log errors of the last 24 hours (GH-4): the count (danger above zero) with a link to the records, or unknown. */
function getLogErrorsValue(logErrors: Exclude<LogErrorsView, { kind: "none" }>, copy: LogErrorsCopy) {
  if (logErrors.kind === "unknown") {
    const reason = copy.unknownReasons[logErrors.reason];
    return (
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <ResultBadge tone={getLogErrorsTone(null)} title={reason} data-log-errors="unknown">
          {copy.unknown}
        </ResultBadge>
        <span className="text-small text-muted-foreground">{reason}</span>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <ResultBadge tone={getLogErrorsTone(logErrors.count)} title={fillMessage(copy.countHint, { count: logErrors.count })} data-log-errors={logErrors.count}>
        {String(logErrors.count)}
      </ResultBadge>
      <ExternalGrafanaLink href={logErrors.exploreUrl} text={copy.exploreLink} data-log-errors-explore="" />
    </span>
  );
}

export interface HealthDetailsProps {
  readonly health: HealthView;
  readonly copy: Copy;
  /** The project's log errors (GH-4); none by default. */
  readonly logErrors?: LogErrorsView;
  readonly logErrorsCopy?: LogErrorsCopy;
}

/** The health with its explanation in words, for the project page where there is room for it: one detail table whose
 * rows are the health, where it was read and the log errors. */
export function HealthDetails({ health, copy, logErrors = NO_LOG_ERRORS, logErrorsCopy }: HealthDetailsProps) {
  const hasLogErrors = logErrors.kind !== "none" && logErrorsCopy !== undefined;
  if (health.kind === "none" && !hasLogErrors) {
    return null;
  }
  const origin = health.kind === "none" || health.kind === "unknown" ? undefined : health.origin;
  const rows = [
    ...(health.kind === "none" ? [] : [{ key: "health", label: copy.label, value: getHealthValue(health, copy) }]),
    ...(origin === undefined ? [] : [{ key: "health-source", label: copy.source, value: getOriginValue(origin, copy) }]),
    ...(logErrors.kind === "none" || logErrorsCopy === undefined ? [] : [{ key: "log-errors", label: logErrorsCopy.label, value: getLogErrorsValue(logErrors, logErrorsCopy) }]),
  ];
  return (
    <section aria-label={copy.label} className="grid gap-1" data-health-details={health.kind}>
      <DetailTable label={copy.detailsLabel} rows={rows} />
    </section>
  );
}
