// A workflow run as one list row, the one look every list of runs uses: what it is on the left, its result badge at
// the top of the right column, and the whole row opens the run on the forge (a new tab) when the run has an address.
// The project history's CI, quality-review and doctor tabs draw it; place it in a theme `List`.
import { ListEntry, ListItem } from "@softure-ai/theme-notion";
import type { ReactNode } from "react";
import type { RunResult } from "../forge/runs.ts";
import { ExternalRowLink } from "./external-row-link.tsx";
import { RunResultBadge } from "./run-result-badge.tsx";

export interface RunRowProps {
  /** What the run is (when it started, which commit it ran on). */
  readonly title: ReactNode;
  /** The run on the forge; null when the forge gave no address, and the row then opens nothing. */
  readonly url: string | null;
  readonly result: RunResult;
  /** The word on the badge ("Passed", "Running", …). */
  readonly resultLabel: string;
  /** Data attributes for the row (`data-*`), e.g. what the row is for tests. */
  readonly rowData?: Readonly<Record<`data-${string}`, string>>;
  /** Data attributes for the badge (`data-*`). */
  readonly badgeData?: Readonly<Record<`data-${string}`, string>>;
}

export function RunRow({ title, url, result, resultLabel, rowData, badgeData }: RunRowProps) {
  return (
    <ListItem>
      <ListEntry
        title={title}
        href={url ?? undefined}
        linkComponent={url === null ? undefined : ExternalRowLink}
        {...rowData}
        status={
          <RunResultBadge result={result} {...badgeData}>
            {resultLabel}
          </RunResultBadge>
        }
      />
    </ListItem>
  );
}
