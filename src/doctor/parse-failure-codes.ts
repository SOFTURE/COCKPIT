// The doctor's failure codes from its CI annotation (`@softure-ai/skills` doctor.py, `report_to_ci`): the message
// lists every code with its count, `code (count), code (count)`. The job log carries the same list as a plain line.
export interface DoctorFailureCode {
  readonly code: string;
  readonly count: number;
}

/** A log is the project's own text: no more codes than this are kept, and none longer, far above what the doctor writes. */
const MAX_CODES = 100;
const MAX_CODE_LENGTH = 200;

const COUNT_PATTERN = /\((\d+)\)$/;

/** Each listed code (the first `MAX_CODES`) with its count; a part without a count counts once, empty parts are skipped. */
export function parseFailureCodes(message: string): DoctorFailureCode[] {
  const codes: DoctorFailureCode[] = [];
  for (const raw of message.split(",")) {
    if (codes.length === MAX_CODES) {
      break;
    }
    const part = raw.trim();
    if (part === "") {
      continue;
    }
    const match = COUNT_PATTERN.exec(part);
    const code = match === null ? "" : part.slice(0, match.index).trim();
    const count = code === "" ? 1 : Number(match?.[1]);
    codes.push({ code: (code === "" ? part : code).slice(0, MAX_CODE_LENGTH), count: count > 0 ? count : 1 });
  }
  return codes;
}

/** How many failures the codes add up to. */
export function countFailures(codes: readonly DoctorFailureCode[]): number {
  return codes.reduce((total, code) => total + code.count, 0);
}

/** The doctor's plain log line (`doctor.py` `report_to_ci`); the `::error title=...::` command does not match it. */
const LOG_LINE_MARKER = "context-doctor failure codes: ";

/**
 * The failure codes from a `context-doctor` job log: its last `context-doctor failure codes: ...` line (a job may run
 * the doctor more than once), behind the log's timestamp. Null when the log has no such line.
 */
export function findLogFailureCodes(log: string): DoctorFailureCode[] | null {
  let listed: string | null = null;
  for (const line of log.split("\n")) {
    const at = line.indexOf(LOG_LINE_MARKER);
    const codes = at === -1 ? "" : line.slice(at + LOG_LINE_MARKER.length).trimEnd();
    if (codes !== "") {
      listed = codes;
    }
  }
  if (listed === null) {
    return null;
  }
  const codes = parseFailureCodes(listed);
  return codes.length === 0 ? null : codes;
}
