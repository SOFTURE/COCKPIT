// A workflow run as a result badge (CT-18's map), the one look every list of runs uses: passed success, failed danger,
// cancelled and still running muted, a running one spinning. The project history's CI and quality-review runs and a
// workflow broadcast's dispatched runs (WD-3) both draw it.
import { ResultBadge, type ResultBadgeProps, type Tone } from "@softure-ai/theme-notion";
import { CircleCheck, CircleDashed, CircleX, LoaderCircle, type LucideIcon } from "lucide-react";
import type { RunResult } from "../forge/runs.ts";

const RUN_LOOKS: Readonly<Record<RunResult, { readonly tone: Tone; readonly icon: LucideIcon }>> = {
  passed: { tone: "success", icon: CircleCheck },
  failed: { tone: "danger", icon: CircleX },
  cancelled: { tone: "muted", icon: CircleDashed },
  running: { tone: "muted", icon: LoaderCircle },
};

export type RunResultBadgeProps = Omit<ResultBadgeProps, "tone" | "icon" | "isSpinning"> & {
  /** How the run looks; the word (`children`) says what exactly it is. */
  readonly result: RunResult;
};

export function RunResultBadge({ result, children, ...attributes }: RunResultBadgeProps) {
  const look = RUN_LOOKS[result];
  return (
    <ResultBadge tone={look.tone} icon={look.icon} isSpinning={result === "running"} {...attributes}>
      {children}
    </ResultBadge>
  );
}
