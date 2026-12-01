// A project's health as a result badge (FR-17, CT-19): healthy, unhealthy with the number of firing alerts (their titles
// in the hint), or unknown with the reason. A project without a health source shows nothing.
import { fillMessage, type AppMessages } from "../../../messages/index.ts";
import { DetailTable, ResultBadge } from "@softure-ai/theme-notion";
import { ExternalLink } from "lucide-react";
import { getHealthTone } from "../../status/state-colors.ts";
import type { HealthView } from "./health-view.ts";
import type { HealthOrigin } from "./project-health.ts";

type Copy = AppMessages["health"];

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

/** Where the health was read (GH-1): the folder and how it was found, with a link to its alerts in Grafana. */
function HealthOriginTable({ origin, copy }: { readonly origin: HealthOrigin; readonly copy: Copy }) {
  const value = (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <span data-health-source={origin.source.kind}>{describeOrigin(copy, origin)}</span>
      <a
        href={origin.alertsUrl}
        className="inline-flex shrink-0 items-center gap-1 text-small underline underline-offset-2"
        rel="noreferrer"
        target="_blank"
        data-health-alerts=""
      >
        <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
        {copy.alertsLink}
      </a>
    </span>
  );
  return <DetailTable label={copy.detailsLabel} rows={[{ key: "health-source", label: copy.source, value }]} />;
}

/** The health with its explanation in words, for the project page where there is room for it. */
export function HealthDetails({ health, copy }: { readonly health: HealthView; readonly copy: Copy }) {
  if (health.kind === "none") {
    return null;
  }
  const { hint } = describeHealth(copy, health);
  const origin = health.kind === "unknown" ? undefined : health.origin;
  return (
    <section aria-label={copy.label} className="grid gap-1" data-health-details={health.kind}>
      <h2 className="text-ui font-semibold">{copy.label}</h2>
      <div>
        <HealthChip health={health} copy={copy} />
      </div>
      <p className="text-small text-muted-foreground">{hint}</p>
      {origin === undefined ? null : <HealthOriginTable origin={origin} copy={copy} />}
    </section>
  );
}
