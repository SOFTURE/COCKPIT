// The cockpit issues COCKPIT creates: the one an answer becomes (FR-5, WORKFLOW §8.6) and the one a broadcast
// becomes in each chosen project (CV-1), the one that promotes a queued roadmap or one of its items to work, and the one that asks a broken project to repair itself (RP-2). Each is prose a person reads, plus the marker the project's coordinator and
// COCKPIT read. It names who answered (FR-16) by display name or the part of the email before
// `@`, never a full address: the issue lives in the project's repository, which may be public.
import type { ReadFailureDetail } from "../../modules/projects/reads.ts";
import { formatBroadcastMarker } from "../broadcast/broadcast-marker.ts";
import type { ErrorReason } from "../project-page/error-reasons.ts";
import { formatRepairMarker } from "../project-page/repair-marker.ts";
import type { BrokenReason } from "../status/project-status.ts";
import { formatPromotionMarker } from "../roadmap/promotion-marker.ts";
import { getPublicAnswererName } from "../team/answerer-name.ts";
import { formatAnswerMarker, type Answer } from "../inbox/answer-marker.ts";
import { isDerivedFromRows, ROUTINE_HOLD_SOURCE, ROUTINE_OWNER_STEPS_SOURCE } from "../state/kept-entries.ts";
import type { OwnerQueueEntry } from "../state/state-schema.ts";
import type { NewForgeIssue } from "./client.ts";
import { ISSUE_LABEL } from "./issue-label.ts";

const ANSWER_WORDS: Readonly<Record<Answer, string>> = { yes: "Yes", no: "No", later: "Later" };

/** A step or a secret is something to do: its yes reads "Done" (the marker still says yes). */
function getAnswerWord(entry: OwnerQueueEntry, answer: Answer): string {
  return answer === "yes" && (entry.kind === "step" || entry.kind === "secret") ? "Done" : ANSWER_WORDS[answer];
}

/** Issue titles stay readable in a list; the full entry text is in the body. */
const TITLE_TEXT_LIMIT = 72;
/** Every issue COCKPIT opens is a cockpit command (`routines/cockpit-command.md` of @softure-ai/skills). */
export const ISSUE_TITLE_PREFIX = "COCKPIT command: ";
/** The closing line of every issue body, naming the cockpit command before its marker. */
const SENT_FROM = "Sent from COCKPIT as a cockpit command: act on it as AGENTS.md says for cockpit issues.";

function shorten(text: string, limit: number): string {
  const line = text.replace(/\s+/g, " ").trim();
  // A cut inside a surrogate pair would leave half a character.
  return line.length <= limit ? line : `${line.slice(0, limit - 3).replace(/[\uD800-\uDBFF]$/, "").trimEnd()}...`;
}

/**
 * Quoted text is the project's or the owner's; an HTML comment in it could pass for the issue's own marker. A lone
 * carriage return ends a line in markdown too, so the text after it would leave the quote.
 */
function quote(text: string): string {
  return text
    .replaceAll("<!--", "&lt;!--")
    .split(/\r\n|\r|\n/)
    .map((line) => `> ${line}`)
    .join("\n");
}

/**
 * Text from outside COCKPIT (an alert's title, a doctor code, an entry's or roadmap's id and path) as an inline
 * code span: no markdown, no HTML, and no `<!--` that could pass for a marker the project acts on.
 */
function toCode(text: string): string {
  const plain = toPlainCode(text);
  return plain === "" ? "`?`" : `\`${plain}\``;
}

/** What `toCode` puts between its backticks. */
function toPlainCode(text: string): string {
  return text.replace(/[`<>\r\n]/g, " ").replace(/\s+/g, " ").trim();
}

/** An item id as text (`CT-10`): no markdown, HTML or line break it could smuggle in. */
function toPlainId(id: string): string {
  return toPlainName(id.replace(/\s+/g, " "));
}

/**
 * The issue's body with its own markers last. Whatever the lines quote, a `<!--` in them is defused here, so the only
 * markers the project's coordinator and COCKPIT can read are the ones COCKPIT wrote.
 */
function buildBody(lines: readonly string[], marker: string): string {
  return `${lines.join("\n").replaceAll("<!--", "&lt;!--")}\n${marker}`;
}

export interface AnswerIssueInput {
  readonly entry: OwnerQueueEntry;
  /** The project's other entries with the same step, settled by this one answer; absent or empty when there are none. */
  readonly sameSteps?: readonly OwnerQueueEntry[];
  readonly answer: Answer;
  readonly note: string | null;
  /** The answerer's stored name (display name or email); null when it is not known. */
  readonly answeredBy: string | null;
}

/** Names in the issue are plain text: no markdown or HTML a name could smuggle in. */
function toPlainName(name: string): string {
  return name.replace(/[<>*_`[\]\\]/g, "").trim();
}

/**
 * What the project does with the answer (WORKFLOW §8.6, SOFTURE/SKILLS 0.37.0), so any session that picks the issue up
 * closes the loop: whatever the answer, the entry leaves the project's owner queue, and COCKPIT lists it until the
 * project's `context/state.json` no longer does. Re-wording the entry instead would show it to the owner again.
 */
function getSettleSteps(entry: OwnerQueueEntry): string[] {
  if (entry.source === ROUTINE_OWNER_STEPS_SOURCE) {
    return [
      `For the project: settle entry ${toCode(entry.id)}, an owner step of a package bump in \`context/workflow.json\` (\`routines.packageUpdates.ownerSteps\`), citing this issue:`,
      "",
      '- done: set `"confirmed": "#<this issue>"` on that `ownerSteps` entry (the next package-update run removes it);',
      "- no: record what follows for the bump, then set `confirmed` with this issue so the step leaves the queue;",
      "- later: leave it without `confirmed`; it stays in the queue.",
      "",
      "Then regenerate `context/state.json` in the same commit, comment what was done and close this issue. COCKPIT drops the entry from the owner's list once the project's state no longer lists it.",
    ];
  }
  if (entry.source === ROUTINE_HOLD_SOURCE) {
    return [
      `For the project: entry ${toCode(entry.id)} is a package the nightly update holds for the owner's decision (\`routines.packageUpdates.hold\` in \`context/workflow.json\`).`,
      "",
      "- yes or no: record it on the hold's issue named in the entry; the next package-update run applies this answer to the held package and removes the hold;",
      "- later: leave the hold as it is.",
      "",
      "Then comment what was done and close this issue. COCKPIT drops the entry from the owner's list once the project's state no longer lists it.",
    ];
  }
  if (isDerivedFromRows(entry.source)) {
    return [
      `For the project: entry ${toCode(entry.id)} comes from the rows of ${toCode(entry.source)} that wait for the owner. No checkbox stands behind it: it leaves the queue once those rows no longer wait.`,
      "",
      "- yes: for a release, record the word as the roadmap header's `Release:` order, citing this issue, and release as the project's rules say; for an owner step, take it as done and update its row;",
      "- no or later: leave the rows as they are, and act on the note when there is one; COCKPIT offers the entry again once this issue is closed.",
      "",
      "Then regenerate `context/state.json` in the same commit, comment what was done and close this issue.",
    ];
  }
  if (entry.source.endsWith("#Roadmap handoff")) {
    return [
      `For the project: entry ${toCode(entry.id)} is a line of ${toCode(entry.source)}, which has no checkbox: it leaves the owner queue once that line is gone.`,
      "",
      "- yes: carry it out and remove the line, citing this issue under `## Notes`; what only the owner can still do stays as a new line;",
      "- no: remove the line and record what follows under `## Notes`, citing this issue;",
      "- later: remove the line and add the item to `context/foundation/roadmaps/roadmap-later.md` with the next number of that roadmap's own prefix, citing this issue.",
      "",
      "Then regenerate `context/state.json` in the same commit, comment what was done and close this issue.",
    ];
  }
  return [
    `For the project: settle entry ${toCode(entry.id)} in ${toCode(entry.source)}, citing this issue, so it leaves the owner queue:`,
    "",
    "- yes: carry it out and tick it `— done: #<this issue>`; what only the owner can still do becomes a new item of `context/foundation/roadmaps/roadmap-later.md`, or a new entry under `## Before the next release` citing this issue when it gates a release or a deploy;",
    "- no: tick it `— declined: #<this issue>` and record what follows;",
    "- later: move the item to `context/foundation/roadmaps/roadmap-later.md` as a new item with the next number of that roadmap's own prefix (its backlog entry moves with it), mark the old row `carried (to roadmaps/roadmap-later.md <new ID>, #<this issue>)` and tick the entry `— later: #<this issue> → <new ID>`.",
    "",
    ...(entry.item === null
      ? []
      : [`When the row of ${toCode(entry.item)} waits for this entry, update the row in the same commit (\`done\`, or \`done_code\` with what still waits), so the state does not list it again.`]),
    "Never re-word the entry in place: the owner has decided, and a changed entry would be shown to them again.",
    "Then regenerate `context/state.json` in the same commit, comment what was done and close this issue. COCKPIT drops the entry from the owner's list once the project's state no longer lists it.",
  ];
}

/** The other entries one answer settles, each with its item and source, so the project ticks every one of them. */
function getSameStepLines(sameSteps: readonly OwnerQueueEntry[]): string[] {
  if (sameSteps.length === 0) {
    return [];
  }
  const entries = sameSteps.map((same) => `- ${toCode(same.id)}${same.item === null ? "" : ` (${toPlainId(same.item)})`} in ${toCode(same.source)}`);
  return ["", "The same step stands in more entries. This answer is for them too; settle each one the same way:", "", ...entries];
}

export function formatAnswerIssue({ entry, sameSteps = [], answer, note, answeredBy }: AnswerIssueInput): NewForgeIssue {
  const word = getAnswerWord(entry, answer);
  const name = answeredBy === null ? "" : toPlainName(getPublicAnswererName(answeredBy));
  const who = name === "" ? "The owner" : `**${name}**`;
  const lines = [
    `${who} answers **${word}** to this entry of the owner queue:`,
    "",
    quote(entry.text),
    "",
    `- Entry: ${toCode(entry.id)}`,
    `- Kind: ${entry.kind}`,
    `- Source: ${toCode(entry.source)}`,
  ];
  if (entry.item !== null) {
    lines.push(`- Item: ${toPlainId(entry.item)}`);
  }
  lines.push(`- Answer: ${word}`);
  if (name !== "") {
    lines.push(`- Answered by: ${name}`);
  }
  if (note !== null) {
    lines.push("", name === "" ? "Note from the owner:" : `Note from ${name}:`, "", quote(note));
  }
  lines.push("", ...getSettleSteps(entry), ...getSameStepLines(sameSteps), "", SENT_FROM, "");
  // One marker line per entry (WORKFLOW §8.6 names one entry per marker).
  const marker = [entry, ...sameSteps].map(({ id }) => formatAnswerMarker({ entry: id, answer })).join("\n");
  return {
    title: `${ISSUE_TITLE_PREFIX}${word}, ${shorten(entry.text, TITLE_TEXT_LIMIT)}`,
    body: buildBody(lines, marker),
    labels: [ISSUE_LABEL],
  };
}

export interface BroadcastIssueInput {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  /** The sender's stored name (display name or email); null when it is not known. */
  readonly sentBy: string | null;
}

/** One broadcast as a cockpit issue: the owner's word to the whole project, quoted, with the broadcast's marker. */
export function formatBroadcastIssue({ id, title, body, sentBy }: BroadcastIssueInput): NewForgeIssue {
  const name = sentBy === null ? "" : toPlainName(getPublicAnswererName(sentBy));
  const who = name === "" ? "The owner" : `**${name}**`;
  const shortTitle = shorten(title, TITLE_TEXT_LIMIT);
  // The issue's title is cut; what it said belongs to the command, so the body carries it whole.
  const isCut = shortTitle !== shorten(title, Number.POSITIVE_INFINITY);
  const lines = [
    `${who} sends this cockpit command to the project:`,
    "",
    quote(isCut ? `${title.trim()}\n\n${body}` : body),
    "",
    `- Broadcast: \`${id}\``,
  ];
  if (name !== "") {
    lines.push(`- Sent by: ${name}`);
  }
  lines.push(
    "",
    "Act on it as AGENTS.md says for cockpit issues, then close this issue: COCKPIT shows the project as done once it is closed.",
    "",
    SENT_FROM,
    "",
  );
  const marker = formatBroadcastMarker({ id });
  return {
    title: `${ISSUE_TITLE_PREFIX}${shortTitle}`,
    body: buildBody(lines, marker),
    labels: [ISSUE_LABEL],
  };
}

/** The slug of the later roadmap: what the owner put off, raised item by item and never promoted as a file (WORKFLOW §5.1). */
export const LATER_ROADMAP_SLUG = "later";

export interface PromotedItem {
  readonly id: string;
  readonly title: string | null;
  readonly outcome: string | null;
  readonly changeId: string | null;
}

export interface PromotionIssueInput {
  readonly roadmap: { readonly slug: string; readonly path: string; readonly title: string };
  /** The one item promoted; null promotes the whole roadmap. */
  readonly item: PromotedItem | null;
  /** The roadmap's open items: listed when the whole roadmap is promoted. */
  readonly openItems: readonly PromotedItem[];
  /** The requester's stored name (display name or email); null when it is not known. */
  readonly requestedBy: string | null;
}

function describeItem(item: PromotedItem): string {
  const title = item.title ?? item.outcome ?? "";
  return title === "" ? `**${item.id}**` : `**${item.id}** ${title.replace(/\s+/g, " ").trim()}`;
}

/** How the project raises one item into the main roadmap (WORKFLOW §5.1 "Taking an entry"; the later roadmap's own rule). */
function getRaiseSteps(slug: string, path: string, subject: string): string[] {
  return [
    `1. Add ${subject} to the main roadmap \`context/foundation/roadmap.md\` as a new item with the next ID of that roadmap's own prefix (\`softure-roadmap --revise\`; create the main roadmap first when there is none), with its outcome, prerequisites and size. It keeps no ID of \`${path}\`.`,
    `2. Take its backlog entry when it has one: \`git mv context/backlog/roadmap-${slug}/<change-id>/change.md context/changes/<change-id>/backlog-input.md\`, then \`softure-new <change-id>\`.`,
    `3. Mark its row in \`${path}\` \`carried (to roadmap.md <new ID>, #<this issue>)\`. What it still waits for (an owner step, data, a date) goes with it as its prerequisite or owner step: the owner has raised it, so it is not left behind.`,
    "4. Regenerate `context/state.json` in the same commit, then run it like any other item: one item, one change, one thread.",
  ];
}

/**
 * A queued roadmap, or one of its items, promoted to work: the owner's word for the project's coordinator, with the
 * SOFTURE steps it takes (WORKFLOW §5.1). The later roadmap is raised item by item and never moved as a file; another
 * queued roadmap is promoted with `softure-roadmap --promote <slug>`.
 */
export function formatPromotionIssue(input: PromotionIssueInput): NewForgeIssue {
  const { requestedBy } = input;
  // The marker keeps the ids as they are; the prose names them without anything that could close a code span or a line.
  const marker = formatPromotionMarker({ roadmap: input.roadmap.slug, item: input.item?.id ?? null });
  const roadmap = { ...input.roadmap, slug: toPlainCode(input.roadmap.slug), path: toPlainCode(input.roadmap.path) };
  const toPlainItem = (item: PromotedItem): PromotedItem => ({ ...item, id: toPlainId(item.id), changeId: item.changeId === null ? null : toPlainCode(item.changeId) });
  const item = input.item === null ? null : toPlainItem(input.item);
  const openItems = input.openItems.map(toPlainItem);
  const name = requestedBy === null ? "" : toPlainName(getPublicAnswererName(requestedBy));
  const who = name === "" ? "The owner" : `**${name}**`;
  const isLater = roadmap.slug === LATER_ROADMAP_SLUG;
  const roadmapName = isLater ? "the later roadmap" : `the queued roadmap \`${roadmap.slug}\``;
  const lines: string[] = [];
  if (item !== null) {
    lines.push(`${who} promotes **${item.id}** of ${roadmapName} (\`${roadmap.path}\`) to work now:`, "", quote([item.title, item.outcome].filter((text) => text !== null && text !== "").join("\n\n") || item.id), "");
    lines.push(`- Roadmap: \`${roadmap.slug}\` (\`${roadmap.path}\`)`, `- Item: ${item.id}`);
    if (item.changeId !== null) {
      lines.push(`- Change ID: \`${item.changeId}\``);
    }
  } else {
    lines.push(`${who} promotes the whole of ${roadmapName} (\`${roadmap.path}\`) to work now. Its open items:`, "");
    lines.push(...(openItems.length === 0 ? ["- (none listed when this was sent)"] : openItems.map((open) => `- ${describeItem(open)}`)), "");
    lines.push(`- Roadmap: \`${roadmap.slug}\` (\`${roadmap.path}\`)`);
  }
  if (name !== "") {
    lines.push(`- Requested by: ${name}`);
  }
  lines.push("");
  if (item !== null) {
    lines.push("For the project: raise this item into the main roadmap (WORKFLOW §5.1):", "", ...getRaiseSteps(roadmap.slug, roadmap.path, "the item"));
  } else if (isLater) {
    lines.push(
      "For the project: the later roadmap is never promoted as a file (WORKFLOW §5.1), so raise every open item listed above into the main roadmap, in this roadmap's order, each like this:",
      "",
      ...getRaiseSteps(roadmap.slug, roadmap.path, "the item"),
      "",
      "`roadmaps/roadmap-later.md` stays, with the raised rows carried.",
    );
  } else {
    lines.push(
      "For the project: this is the owner's word to promote the roadmap (WORKFLOW §5.1):",
      "",
      `1. Run \`softure-roadmap --promote ${roadmap.slug}\`: the main roadmap is closed first (WORKFLOW §5.2, open rows carried), \`${roadmap.path}\` becomes \`context/foundation/roadmap.md\` with \`status: ready\`.`,
      `2. Take its ready entries from \`context/backlog/roadmap-${roadmap.slug}/\` as WORKFLOW §5.1 says, and start the run: one item, one change, one thread.`,
      "3. Regenerate `context/state.json` in the same commit.",
      "",
      "When the main roadmap cannot be closed yet, raise the open items into it instead, each like this:",
      "",
      ...getRaiseSteps(roadmap.slug, roadmap.path, "the item"),
    );
  }
  lines.push("", "Then comment what was done (the new IDs, the pull request) and close this issue.", "", SENT_FROM, "");
  const subject = item !== null ? `promote ${item.id} to work, ${shorten(item.title ?? item.outcome ?? roadmap.slug, TITLE_TEXT_LIMIT)}` : `promote the whole ${isLater ? "later roadmap" : `roadmap ${roadmap.slug}`} to work`;
  return { title: `${ISSUE_TITLE_PREFIX}${subject}`, body: buildBody(lines, marker), labels: [ISSUE_LABEL] };
}

const REPAIR_WORDS: Readonly<Record<BrokenReason, string>> = {
  state_unreadable: "state unreadable",
  ci_failed: "CI failed",
  doctor_failing: "doctor failing",
  unhealthy: "alerts firing",
};

/** What the project restores for each reason, in the body's closing list. */
const REPAIR_STEPS: Readonly<Record<BrokenReason, string>> = {
  state_unreadable: "make `context/state.json` readable and valid against the contract again (regenerate it with the workflow's scripts, never by hand);",
  ci_failed: "bring the CI on the main branch back to green;",
  doctor_failing: "make `npx --no softure-skills doctor` pass again (the `context-doctor` job on the main branch);",
  unhealthy: "resolve the firing alerts, or what causes them;",
};

/** A link the forge gave, as an autolink; anything that is not an http(s) URL is left out. */
function toLink(url: string): string | null {
  const plain = url.replace(/[\s<>`]/g, "");
  return /^https?:\/\//.test(plain) ? `<${plain}>` : null;
}

/** What exactly failed in the read (RP-3), as sub-lines; the mismatches come from the project's file, so each is a code span. */
function describeReadDetail(detail: ReadFailureDetail | null): string[] {
  if (detail === null) {
    return [];
  }
  if (detail.kind === "forge") {
    return [`   - Forge answer: ${detail.status === null ? "no HTTP status" : `HTTP ${String(detail.status)}`} (\`${detail.code}\`)`];
  }
  return ["   - Does not match the contract:", ...detail.mismatches.map((mismatch) => `     - ${toCode(mismatch)}`)];
}

function describeRepairReason(entry: ErrorReason): string[] {
  const word = `**${REPAIR_WORDS[entry.reason]}**`;
  switch (entry.reason) {
    case "state_unreadable":
      if (entry.failure === null) {
        return [`${word}: the stored \`context/state.json\` no longer matches the contract.`];
      }
      return [
        `${word}: \`context/state.json\` could not be read (\`${entry.failure.status}\`) at ${entry.failure.readAt.toISOString()}; ${entry.failure.lastGoodAt === null ? "it was never read well" : `last read well at ${entry.failure.lastGoodAt.toISOString()}`}.`,
        ...describeReadDetail(entry.failure.detail),
      ];
    case "ci_failed": {
      const link = toLink(entry.run.url);
      const source = entry.run.pullRequest === null ? "the last CI run on the main branch failed" : `the CI of the last merged pull request #${String(entry.run.pullRequest.number)} failed (the main branch has no CI run of its own)`;
      const lines = [`${word}: ${source} (${entry.run.at})${link === null ? "." : `: ${link}`}`];
      const pullRequest = entry.run.pullRequest === null ? null : toLink(entry.run.pullRequest.url);
      if (pullRequest !== null) {
        lines.push(`   - Pull request: ${pullRequest}`);
      }
      return lines;
    }
    case "doctor_failing": {
      const link = entry.doctor.url === null ? null : toLink(entry.doctor.url);
      const lines = [`${word}: the \`context-doctor\` job fails on the main branch${link === null ? "." : `: ${link}`}`];
      if (entry.doctor.codes !== null && entry.doctor.codes.length > 0) {
        lines.push(`   - Failure codes: ${entry.doctor.codes.map((code) => `${toCode(code.code)} (${String(code.count)})`).join(", ")}`);
      }
      return lines;
    }
    case "unhealthy":
      return [`${word}: the observability backend reports alerts firing: ${entry.firing.map(toCode).join(", ")}.`];
  }
}

export interface RepairIssueInput {
  /** The project's broken reasons with their evidence, in `BROKEN_REASONS` order. */
  readonly reasons: readonly ErrorReason[];
  /** The requester's stored name (display name or email); null when it is not known. */
  readonly requestedBy: string | null;
}

/** A broken project asked to repair itself (RP-2): why COCKPIT marks it broken, with the evidence, and what to restore. */
export function formatRepairIssue({ reasons, requestedBy }: RepairIssueInput): NewForgeIssue {
  const name = requestedBy === null ? "" : toPlainName(getPublicAnswererName(requestedBy));
  const who = name === "" ? "The owner" : `**${name}**`;
  const codes = reasons.map((entry) => entry.reason);
  const lines = [
    `${who} asks the project to repair itself: COCKPIT marks it broken, for ${reasons.length === 1 ? "this reason" : "these reasons"}.`,
    "",
    ...reasons.flatMap((entry, index) => {
      const [first = "", ...rest] = describeRepairReason(entry);
      return [`${String(index + 1)}. ${first}`, ...rest];
    }),
    "",
    `- Reasons: ${codes.map((code) => `\`${code}\``).join(", ")}`,
  ];
  if (name !== "") {
    lines.push(`- Requested by: ${name}`);
  }
  lines.push(
    "",
    "For the project: repair it as one change of its own (one item, one change, one thread), only what the reasons above name:",
    "",
    ...codes.map((code) => `- ${REPAIR_STEPS[code]}`),
    "",
    "Then comment what was done (the pull request, the merge SHA) and close this issue. COCKPIT shows the project healthy again once its next scan reads it so.",
    "",
    SENT_FROM,
    "",
  );
  const marker = formatRepairMarker({ reasons: codes });
  return {
    title: `${ISSUE_TITLE_PREFIX}repair the project (${codes.map((code) => REPAIR_WORDS[code]).join(", ")})`,
    body: buildBody(lines, marker),
    labels: [ISSUE_LABEL],
  };
}
