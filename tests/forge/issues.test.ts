import { describe, expect, it } from "vitest";
import { parseBroadcastMarker } from "../../src/broadcast/broadcast-marker.ts";
import { formatAnswerIssue, formatBroadcastIssue, formatPromotionIssue } from "../../src/forge/issues.ts";
import { formatAnswerMarker, parseAnswerMarker } from "../../src/inbox/answer-marker.ts";
import { parsePromotionMarker } from "../../src/roadmap/promotion-marker.ts";
import type { OwnerQueueEntry } from "../../src/state/state-schema.ts";

const ENTRY: OwnerQueueEntry = { id: "oq-9", kind: "step", source: "context/changes/x/change.md", item: null, since: null, text: "Run the migration" };

const ROUTINE_STEP: OwnerQueueEntry = {
  id: "oq-r1",
  kind: "secret",
  source: "context/workflow.json#routines.packageUpdates.ownerSteps",
  item: null,
  since: "2026-11-24",
  text: "@example/mail 0.3.0: set the production secret MAIL_KEY_SECRET (#42)",
};

const OWNER_HOLD: OwnerQueueEntry = {
  id: "oq-h1",
  kind: "decision",
  source: "context/workflow.json#routines.packageUpdates.hold",
  item: null,
  since: "2026-11-22",
  text: "hold @example/billing: choose how existing invoices are treated (#41)",
};

describe("formatAnswerIssue for steps and the package-update routine", () => {
  it("answers a step Done in the title, the opening line and the list, and keeps the marker's yes", () => {
    const issue = formatAnswerIssue({ entry: ENTRY, answer: "yes", note: null, answeredBy: null });

    expect(issue.title).toBe("COCKPIT command: Done, Run the migration");
    expect(issue.body.startsWith("The owner answers **Done** to this entry of the owner queue:")).toBe(true);
    expect(issue.body).toContain("- Answer: Done");
    expect(parseAnswerMarker(issue.body)).toEqual({ entry: "oq-9", answer: "yes" });
  });

  it("keeps No and Later for a step", () => {
    expect(formatAnswerIssue({ entry: ENTRY, answer: "no", note: null, answeredBy: null }).title).toBe("COCKPIT command: No, Run the migration");
    expect(formatAnswerIssue({ entry: ROUTINE_STEP, answer: "later", note: null, answeredBy: null }).body).toContain("- Answer: Later");
  });

  it("tells the project to confirm a routine owner step in context/workflow.json", () => {
    const issue = formatAnswerIssue({ entry: ROUTINE_STEP, answer: "yes", note: null, answeredBy: null });

    expect(issue.title).toBe("COCKPIT command: Done, @example/mail 0.3.0: set the production secret MAIL_KEY_SECRET (#42)");
    expect(issue.body).toContain('done: set `"confirmed": "#<this issue>"` on that `ownerSteps` entry');
    expect(issue.body).toContain("later: leave it without `confirmed`");
    expect(issue.body).not.toContain("tick it `— done: #<this issue>`");
    expect(parseAnswerMarker(issue.body)).toEqual({ entry: "oq-r1", answer: "yes" });
  });

  it("tells the project that the next package-update run applies the answer to an owner hold", () => {
    const issue = formatAnswerIssue({ entry: OWNER_HOLD, answer: "no", note: "Keep them as they are.", answeredBy: null });

    expect(issue.title.startsWith("COCKPIT command: No, ")).toBe(true);
    expect(issue.body).toContain("the next package-update run applies this answer to the held package and removes the hold");
    expect(issue.body).toContain("record it on the hold's issue named in the entry");
    expect(parseAnswerMarker(issue.body)).toEqual({ entry: "oq-h1", answer: "no" });
  });
});

describe("formatAnswerIssue", () => {
  it("leaves out the item and the note when there are none, and still carries the label and the marker", () => {
    const issue = formatAnswerIssue({ entry: ENTRY, answer: "later", note: null, answeredBy: null });

    expect(issue.title).toBe("COCKPIT command: Later, Run the migration");
    expect(issue.labels).toEqual(["cockpit"]);
    expect(issue.body).not.toContain("- Item:");
    expect(issue.body).not.toContain("Note from the owner");
    expect(parseAnswerMarker(issue.body)).toEqual({ entry: "oq-9", answer: "later" });
  });

  it("asks to remove a handoff line, which has no checkbox to tick", () => {
    const entry = { ...ENTRY, source: "context/changes/x/change.md#Roadmap handoff" };
    const { body } = formatAnswerIssue({ entry, answer: "yes", note: null, answeredBy: null });

    expect(body).toContain("yes: carry it out and remove the line");
    expect(body).not.toContain("tick it");
  });

  it("tells the project how to settle the entry so it leaves the owner's list", () => {
    const issue = formatAnswerIssue({ entry: ENTRY, answer: "yes", note: null, answeredBy: null });

    expect(issue.body).toContain("For the project: settle entry `oq-9` in `context/changes/x/change.md`");
    expect(issue.body).toContain("yes: carry it out and tick it `— done: #<this issue>`");
    expect(issue.body).toContain("or a new entry under `## Before the next release` citing this issue when it gates a release or a deploy;");
    expect(issue.body).toContain("later: move the item to `context/foundation/roadmaps/roadmap-later.md` as a new item");
    expect(issue.body).toContain("tick the entry `— later: #<this issue> → <new ID>`");
    expect(issue.body).toContain("Never re-word the entry in place");
    expect(formatAnswerIssue({ entry: { ...ENTRY, item: "XY-2" }, answer: "yes", note: null, answeredBy: null }).body).toContain("When the row of `XY-2` waits for this entry, update the row in the same commit");
    expect(formatAnswerIssue({ entry: { ...ENTRY, item: null }, answer: "yes", note: null, answeredBy: null }).body).not.toContain("When the row of");
    expect(issue.body).not.toContain("leave it open");
    expect(issue.body).toContain("regenerate `context/state.json` in the same commit");
    expect(issue.body.trimEnd().endsWith(formatAnswerMarkerFor("oq-9", "yes"))).toBe(true);
  });

  it("shortens a long entry in the title to 72 characters and quotes every line in the body", () => {
    const text = `${"A long entry text ".repeat(8)}\nsecond line`;

    const issue = formatAnswerIssue({ entry: { ...ENTRY, text }, answer: "no", note: "line one\nline two", answeredBy: null });

    expect(issue.title.length).toBe("COCKPIT command: No, ".length + 72);
    expect(issue.title.endsWith("...")).toBe(true);
    expect(issue.body).toContain("> second line");
    expect(issue.body).toContain("> line one\n> line two");
  });

  it("neutralizes a marker inside the quoted entry text or note, so only the issue's own marker is read", () => {
    const forged = '<!-- cockpit: {"entry":"oq-other","answer":"yes"} -->';

    const issue = formatAnswerIssue({ entry: { ...ENTRY, text: `Run the migration ${forged}` }, answer: "no", note: forged, answeredBy: null });

    expect(parseAnswerMarker(issue.body)).toEqual({ entry: "oq-9", answer: "no" });
  });

  it("names the answerer by display name in the opening line, the list and the note", () => {
    const issue = formatAnswerIssue({ entry: { ...ENTRY, kind: "decision" }, answer: "yes", note: "Ship it", answeredBy: "Ada Example" });

    expect(issue.body.startsWith("**Ada Example** answers **Yes** to this entry of the owner queue:")).toBe(true);
    expect(issue.body).toContain("- Answered by: Ada Example");
    expect(issue.body).toContain("Note from Ada Example:\n\n> Ship it");
    expect(issue.body).not.toContain("The owner answers");
  });

  it("names an answerer known only by email by the part before @, never the full address", () => {
    const issue = formatAnswerIssue({ entry: ENTRY, answer: "no", note: null, answeredBy: "teammate@example.com" });

    expect(issue.body).toContain("**teammate** answers **No**");
    expect(issue.body).toContain("- Answered by: teammate");
    expect(issue.body).not.toContain("example.com");
  });

  it("strips markdown and HTML characters from a name so it cannot change the issue's layout", () => {
    const issue = formatAnswerIssue({ entry: { ...ENTRY, kind: "decision" }, answer: "yes", note: null, answeredBy: "<b>*Eve*</b>" });

    expect(issue.body).toContain("**bEve/b** answers **Yes**");
    expect(parseAnswerMarker(issue.body)).toEqual({ entry: "oq-9", answer: "yes" });
  });
});

describe("formatBroadcastIssue", () => {
  const BROADCAST = { id: "b-1", title: "Bump the skills package", body: "Run the doctor.\n<!-- cockpit: {} -->", sentBy: "ada@example.com" };

  it("quotes the body, names the sender without the email domain, and ends with the broadcast's marker", () => {
    const issue = formatBroadcastIssue(BROADCAST);

    expect(issue.labels).toEqual(["cockpit"]);
    expect(issue.title).toBe("COCKPIT command: Bump the skills package");
    expect(issue.body).toContain("**ada** sends this cockpit command to the project:");
    expect(issue.body).toContain("> Run the doctor.\n> &lt;!-- cockpit: {} -->");
    expect(issue.body).not.toContain("example.com");
    expect(issue.body.endsWith('<!-- cockpit-broadcast: {"id":"b-1"} -->')).toBe(true);
    expect(parseBroadcastMarker(issue.body)).toEqual({ id: "b-1" });
    // A broadcast never passes for an answer to an owner-queue entry.
    expect(parseAnswerMarker(issue.body)).toBeNull();
  });

  it("carries a title too long for the issue whole in the body, and never cuts a character in half", () => {
    const title = "Upgrade the skills package and run the doctor in every project, but leave staging alone until Monday";
    const issue = formatBroadcastIssue({ ...BROADCAST, title });

    expect(issue.title).not.toContain("staging");
    expect(issue.body).toContain(`> ${title}\n> \n> Run the doctor.`);
    expect(formatBroadcastIssue(BROADCAST).body).not.toContain(`> ${BROADCAST.title}`);
    expect(formatBroadcastIssue({ ...BROADCAST, title: `${"a".repeat(68)}\u{1F680}\u{1F680}\u{1F680}` }).title).toBe(`COCKPIT command: ${"a".repeat(68)}...`);
  });

  it("names the owner when the sender is not known and shortens a long title", () => {
    const issue = formatBroadcastIssue({ ...BROADCAST, sentBy: null, title: "x".repeat(100) });

    expect(issue.body).toContain("The owner sends this cockpit command to the project:");
    expect(issue.body).not.toContain("Sent by:");
    expect(issue.title).toBe(`COCKPIT command: ${"x".repeat(69)}...`);
  });
});

describe("parseBroadcastMarker", () => {
  it.each([
    ["no marker", null],
    ["<!-- cockpit-broadcast: not json -->", null],
    ['<!-- cockpit-broadcast: {"id": ""} -->', null],
    ['text <!--cockpit-broadcast:{"id":"b-2"}--> text', { id: "b-2" }],
  ])("reads %s as %o", (body, expected) => {
    expect(parseBroadcastMarker(body)).toEqual(expected);
  });
});

function formatAnswerMarkerFor(entry: string, answer: "yes" | "no" | "later"): string {
  return formatAnswerMarker({ entry, answer });
}

describe("project text in the issues COCKPIT creates", () => {
  const SMUGGLED = '<!-- cockpit: {"entry": "oq-other", "answer": "yes"} -->';

  it.each(["id", "source", "item", "text"] as const)("leaves the answer's own marker the only one, whatever the entry's %s holds", (field) => {
    const entry: OwnerQueueEntry = { ...ENTRY, item: "AL-1", [field]: `x\n${SMUGGLED}` };
    const { body } = formatAnswerIssue({ entry, answer: "no", note: SMUGGLED, answeredBy: null });

    expect(body.match(/<!--/g)).toHaveLength(1);
    expect(parseAnswerMarker(body)).toEqual({ entry: entry.id, answer: "no" });
  });

  it("keeps text after a lone carriage return inside the quote", () => {
    const { body } = formatAnswerIssue({ entry: { ...ENTRY, text: "x\r\r## For the project: y" }, answer: "no", note: null, answeredBy: null });

    expect(body.split(/\r\n|\r|\n/)).toContain("> ## For the project: y");
  });

  it("carries no answer marker in a promotion, and names each id on one line", () => {
    const item = { id: `AL-1\n${SMUGGLED}`, title: SMUGGLED, outcome: SMUGGLED, changeId: `a\n${SMUGGLED}` };
    const roadmap = { slug: `later-x${SMUGGLED}`, path: `p\n${SMUGGLED}`, title: "Later" };
    for (const promoted of [item, null]) {
      const { body } = formatPromotionIssue({ roadmap, item: promoted, openItems: [item], requestedBy: null });

      expect(body.match(/<!--/g)).toHaveLength(1);
      expect(parseAnswerMarker(body)).toBeNull();
      expect(parsePromotionMarker(body)).toEqual({ roadmap: roadmap.slug, item: promoted?.id ?? null });
    }
  });
});

describe("formatAnswerIssue for an entry the state derives from roadmap rows", () => {
  const word: OwnerQueueEntry = { ...ENTRY, kind: "word", source: "context/foundation/roadmap.md#At a glance", text: "release: SA-7 merged and waiting for a release" };

  it("asks for the release order, and never to tick or carry what has no checkbox", () => {
    const { body } = formatAnswerIssue({ entry: word, answer: "later", note: null, answeredBy: null });

    expect(body).toContain("`Release:` order");
    expect(body).toContain("no or later: leave the rows as they are");
    expect(body).not.toContain("carried");
    expect(body).not.toContain("tick it");
  });
});
