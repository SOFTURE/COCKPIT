// The marker a repair issue carries (RP-2): `<!-- cockpit-repair: {"reasons": ["ci_failed", ...]} -->`. COCKPIT finds
// the project's open repair by it, so a second press, a retry or a lost answer never creates another. Its own name,
// like `cockpit-promote:` and `cockpit-broadcast:`: the bare `cockpit:` marker is an owner-queue answer, both to
// COCKPIT and to the project's own skill.
import { z } from "zod";
import { BROKEN_REASONS, type BrokenReason } from "../status/project-status.ts";
import { formatMarkerJson } from "../forge/marker-json.ts";

const MARKER_PATTERN = /<!--\s*cockpit-repair:\s*(\{[^{}]*\})\s*-->/;
const markerSchema = z.object({ reasons: z.array(z.enum(BROKEN_REASONS)) });

export interface RepairMarker {
  /** The broken reasons the issue was filed for, in `BROKEN_REASONS` order. */
  readonly reasons: readonly BrokenReason[];
}

export function parseRepairMarker(body: string): RepairMarker | null {
  const match = MARKER_PATTERN.exec(body);
  if (match?.[1] === undefined) {
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(match[1]);
  } catch {
    // A hand-edited marker that is not JSON names no repair.
    return null;
  }
  const parsed = markerSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

export function formatRepairMarker(marker: RepairMarker): string {
  return `<!-- cockpit-repair: ${formatMarkerJson({ reasons: marker.reasons })} -->`;
}
