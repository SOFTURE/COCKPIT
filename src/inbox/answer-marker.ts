// The marker a cockpit issue carries when it answers an owner-queue entry (WORKFLOW §8.6):
// `<!-- cockpit: {"entry": "<id>", "answer": "yes|no|later"} -->`, the only answer marker COCKPIT writes and reads.
// An answer to several entries with the same step carries one such line per entry.
import { z } from "zod";
import { formatMarkerJson } from "../forge/marker-json.ts";

export const ANSWERS = ["yes", "no", "later"] as const;
export type Answer = (typeof ANSWERS)[number];

export interface AnswerMarker {
  readonly entry: string;
  readonly answer: Answer;
}

const MARKER_PATTERN = /<!--\s*cockpit:\s*(\{[^{}]*\})\s*-->/g;
const markerSchema = z.object({ entry: z.string().min(1), answer: z.enum(ANSWERS) });

function parseMarkerJson(text: string): AnswerMarker | null {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // A hand-edited marker that is not JSON answers nothing.
    return null;
  }
  const parsed = markerSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

/** Every answer the body carries, in order; none when it carries no valid marker. */
export function parseAnswerMarkers(body: string): AnswerMarker[] {
  return [...body.matchAll(MARKER_PATTERN)].flatMap((match) => {
    const marker = parseMarkerJson(match[1] ?? "");
    return marker === null ? [] : [marker];
  });
}

/** The first answer the body carries. */
export function parseAnswerMarker(body: string): AnswerMarker | null {
  return parseAnswerMarkers(body)[0] ?? null;
}

export function formatAnswerMarker(marker: AnswerMarker): string {
  return `<!-- cockpit: ${formatMarkerJson({ entry: marker.entry, answer: marker.answer })} -->`;
}
