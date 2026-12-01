// The readable inbox: a row is compact (the item, a short title, one line of facts) and opens a dialog for the whole
// entry and the answer; the answer buttons are no longer on the row.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { INITIAL_ANSWER_FORM_STATE } from "../../src/inbox/answer-form-state.ts";
import type { AnswerState, InboxRow as InboxRowData } from "../../src/inbox/build-inbox.ts";
import { InboxRow } from "../../src/inbox/inbox-row.tsx";
import { countText, getRowPart } from "../support/row-markup.ts";

const COPY = getMessages("en").inbox;
const TEXT = "**AL-12**: turn the digest on: verify the mail domain and set `MAIL_KEY` in the production environment (carried over from alpha-v2)";

function row(answer: AnswerState): InboxRowData {
  return {
    projectKey: "example-org/alpha-app",
    projectName: "example-org/alpha-app",
    entry: { id: "oq-alpha-12", kind: "decision", source: "context/foundation/roadmaps/roadmap-later.md#Owner decisions and checks", item: "AL-12", since: "2026-11-26", text: TEXT },
    ageDays: 5,
    answer,
    previousAnswer: null,
    sourceTitle: "Roadmap later",
  };
}

function render(data: InboxRowData): string {
  return renderToStaticMarkup(
    <InboxRow row={data} copy={COPY} answerAction={() => Promise.resolve(INITIAL_ANSWER_FORM_STATE)} formatDay={(day) => `day ${day}`} />,
  );
}

describe("a compact inbox row", () => {
  it("shows the item and the short title as the button that opens the details, not the whole text", () => {
    const markup = render(row({ kind: "open" }));
    const identity = getRowPart(markup, "identity");
    expect(identity).toContain('aria-label="Show the details of AL-12: Turn the digest on"');
    expect(identity).toContain('aria-haspopup="dialog"');
    expect(countText(identity, "AL-12 ·")).toBe(1);
    expect(countText(identity, "Turn the digest on")).toBe(1);
    expect(countText(markup, "MAIL_KEY")).toBe(0);
  });

  it("names the kind, the added day with its age and the source file on the facts line", () => {
    const identity = getRowPart(render(row({ kind: "open" })), "identity");
    expect(countText(identity, "Decision")).toBe(1);
    expect(countText(identity, "added day 2026-11-26 (5 days)")).toBe(1);
    expect(countText(identity, "from roadmap-later.md")).toBe(1);
    expect(identity).toContain('title="Roadmap later (context/foundation/roadmaps/roadmap-later.md#Owner decisions and checks)"');
  });

  it("offers Details and answer on an open row instead of the answer buttons", () => {
    const side = getRowPart(render(row({ kind: "open" })), "side");
    expect(countText(side, "Details and answer")).toBe(1);
    expect(side).not.toContain(COPY.answerGroup);
    expect(countText(side, "Yes")).toBe(0);
  });

  it("drops Details and answer once the entry is answered, the title still opens the details", () => {
    const markup = render(row({ kind: "sent", answer: "yes", issueNumber: 3, issueUrl: "https://forge.example.test/issues/3", answeredBy: null }));
    expect(countText(getRowPart(markup, "side"), "Details and answer")).toBe(0);
    expect(getRowPart(markup, "identity")).toContain("data-entry-title");
  });
});

describe("the same compact row on the project page", () => {
  it.each(["word", "decision", "step", "secret"] as const)("renders a %s entry without the project, with Details and answer, never the answer buttons", (kind) => {
    const data = { ...row({ kind: "open" }), entry: { ...row({ kind: "open" }).entry, kind } };
    const markup = renderToStaticMarkup(<InboxRow row={data} copy={COPY} answerAction={() => Promise.resolve(INITIAL_ANSWER_FORM_STATE)} showProject={false} />);
    expect(getRowPart(markup, "identity")).toContain("data-entry-title");
    expect(countText(getRowPart(markup, "identity"), "example-org/alpha-app")).toBe(0);
    expect(countText(getRowPart(markup, "side"), "Details and answer")).toBe(1);
    expect(markup).not.toContain(COPY.answerGroup);
    expect(countText(markup, COPY.secretHint)).toBe(0);
  });
});
