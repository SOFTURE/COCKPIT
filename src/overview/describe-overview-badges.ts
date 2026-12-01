// The overview row's short badges (the owner's word, 2026-12-01): one or two words each, the colour telling done
// (success) from waiting or missing (warning), failed (danger) and unknown (muted). The long wording stays in
// describe-overview-row.ts for the details table, the terminal and MCP.
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { Tone } from "@softure-ai/theme-notion";
import { getRunTone } from "../status/state-colors.ts";
import type { OverviewNumbers, OverviewRelease, OverviewRun } from "./build-overview.ts";
import { describeRun } from "./describe-overview-row.ts";

type Copy = AppMessages["overview"];

export interface ShortBadge {
  readonly text: string;
  readonly tone: Tone;
}

export function getRoadmapBadge(copy: Copy, roadmap: OverviewNumbers["activeRoadmap"]): ShortBadge {
  return roadmap === null ? { text: copy.noRoadmap, tone: "muted" } : { text: copy.roadmapActive, tone: "default" };
}

export function getWaitingBadge(copy: Copy, numbers: OverviewNumbers): ShortBadge {
  return { text: fillMessage(copy.waiting, { count: numbers.waiting }), tone: numbers.unanswered > 0 ? "warning" : "muted" };
}

export function getReleaseBadge(copy: Copy, release: OverviewRelease | null): ShortBadge {
  return release === null ? { text: copy.noRelease, tone: "warning" } : { text: copy.released, tone: "success" };
}

/** A run's tone on a badge: like everywhere else, except that a run that never happened is missing (warning). */
export function getRunBadgeTone(run: OverviewRun): Tone {
  return run.kind === "none" ? "warning" : getRunTone(run);
}

/** A run as its label and result only ("CI passed", "Quality review: none"), without the time or the source. */
export function getRunBadge(copy: Copy, label: string, run: OverviewRun): ShortBadge {
  const text = run.kind === "run" ? fillMessage(copy.runValue, { label, result: copy.runResults[run.result] }) : describeRun(copy, label, run, () => "");
  return { text, tone: getRunBadgeTone(run) };
}
