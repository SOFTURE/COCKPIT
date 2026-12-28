import { describe, expect, it } from "vitest";
import { parseRoadmap, parseStatus } from "../../src/roadmap/parse-roadmap.ts";

const ROADMAP = `---
project: "Notebook"
roadmap: notes-v1
version: 2
status: ready
updated: 2026-11-20
---

# Roadmap notes-v1: notes that sync

> Run-wide orders, read by orchestrators (not parsed):
> - Release: no
> - Start: after the beta feedback
> - Owner at the keyboard (\`Mode: owner\`): NB-1, NB-2

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **NB-1** | \`notes-storage\` | notes are stored | — | autonomous | done |
| **NB-2** | \`notes-sync\` | notes sync across devices | NB-1 | autonomous | **in_progress** (plan, since 2026-11-19) |
| **NB-3** | \`notes-share\` | a note is shared by link | NB-1, NB-2 | manual | blocked (waits for an upstream fix) |

## Items

### NB-1: Notes storage
- **Change ID:** \`notes-storage\`
- **Status:** done
- **Outcome:** notes are stored in the database
  with their history.
- **Prerequisites:** —
- **Size:** S

### NB-2: Notes sync
- **Change ID:** \`notes-sync\`
- **Size:** M
- **Unknowns:**
  - Which conflict rule wins? (owner: research;
    blocks: no)
  - How large can a note be?

## Before the next release
- [ ] **NB-2**: set the sync secret
- [x] **NB-1**: create the bucket

## Owner decisions and checks
- [ ] **NB-3**: approve the sharing scope

## Done
- [ ] not an owner check
`;

describe("parseRoadmap", () => {
  it("reads the frontmatter, the title and the run-wide orders", () => {
    const roadmap = parseRoadmap(ROADMAP);

    expect(roadmap.frontmatter).toEqual({ project: "Notebook", roadmap: "notes-v1", version: "2", status: "ready", updated: "2026-11-20" });
    expect(roadmap.title).toBe("Roadmap notes-v1: notes that sync");
    expect(roadmap.orders).toEqual([
      { label: "Release", note: null, text: "no" },
      { label: "Start", note: null, text: "after the beta feedback" },
      // A colon inside code in the label does not end it; the label's parenthetical is kept apart as its note.
      { label: "Owner at the keyboard", note: "`Mode: owner`", text: "NB-1, NB-2" },
    ]);
  });

  it("reads the at-a-glance rows with change, outcome, prerequisites, mode and status", () => {
    const { rows } = parseRoadmap(ROADMAP);

    expect(rows.map((row) => row.id)).toEqual(["NB-1", "NB-2", "NB-3"]);
    expect(rows[0]).toEqual({ id: "NB-1", changeId: "notes-storage", outcome: "notes are stored", prerequisites: [], mode: "autonomous", status: { keyword: "done", detail: null } });
    expect(rows[1]?.status).toEqual({ keyword: "in_progress", detail: "plan, since 2026-11-19" });
    expect(rows[2]?.prerequisites).toEqual(["NB-1", "NB-2"]);
    expect(rows[2]?.status).toEqual({ keyword: "blocked", detail: "waits for an upstream fix" });
  });

  it("reads an order with the lines it wraps onto, up to the next one", () => {
    const text = "# Notes\n\n> Run-wide orders:\n> - Release: ordered 2026-11-20: one release\n>   and one deploy after NB-2;\n>   **NB-3** waits.\n> - Parallelism: 2\n>\n> A note of its own.\n";
    expect(parseRoadmap(text).orders).toEqual([
      { label: "Release", note: null, text: "ordered 2026-11-20: one release and one deploy after NB-2; **NB-3** waits." },
      { label: "Parallelism", note: null, text: "2" },
    ]);
  });

  it("reads item blocks, joining wrapped lines and nested list items", () => {
    const { items } = parseRoadmap(ROADMAP);

    expect(items.map((item) => [item.id, item.title])).toEqual([
      ["NB-1", "Notes storage"],
      ["NB-2", "Notes sync"],
    ]);
    expect(items[0]?.fields.find((field) => field.label === "Outcome")?.text).toBe("notes are stored in the database with their history.");
    expect(items[1]?.fields.find((field) => field.label === "Unknowns")).toEqual({
      label: "Unknowns",
      text: "",
      list: ["Which conflict rule wins? (owner: research; blocks: no)", "How large can a note be?"],
    });
  });

  it("reads the checkboxes of the owner sections only", () => {
    const { checks } = parseRoadmap(ROADMAP);

    expect(checks).toEqual([
      { section: "Before the next release", text: "**NB-2**: set the sync secret", isDone: false },
      { section: "Before the next release", text: "**NB-1**: create the bucket", isDone: true },
      { section: "Owner decisions and checks", text: "**NB-3**: approve the sharing scope", isDone: false },
    ]);
  });

  it("returns empty parts for an empty file", () => {
    expect(parseRoadmap("")).toEqual({ frontmatter: {}, title: null, goal: null, orders: [], rows: [], hasEmptyTable: false, items: [], checks: [] });
  });

  it("reads item blocks of a roadmap without a table", () => {
    const roadmap = parseRoadmap("# Later\n\n### LT-1: Something later\n- **Status:** proposed\n");

    expect(roadmap.rows).toEqual([]);
    expect(roadmap.items).toEqual([{ id: "LT-1", title: "Something later", fields: [{ label: "Status", text: "proposed", list: [] }] }]);
  });
});

describe("parseRoadmap with comments", () => {
  it("strips comments from rows, titles, fields, list entries and checks", () => {
    const parsed = parseRoadmap(`# T

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **AB-1** | \`ab-1\` | an outcome <!-- x --> here | — | autonomous | ready |

### AB-1: Title <!-- hidden -->
- **Feedback:** said (<!-- language: pl -->"tak"<!-- /language -->)
- **Unknowns:**
  - one <!-- y --> question

## Before the next release
- [ ] a step <!-- z -->
`);
    expect(parsed.rows[0]?.outcome).toBe("an outcome here");
    expect(parsed.items[0]?.title).toBe("Title");
    expect(parsed.items[0]?.fields).toEqual([
      { label: "Feedback", text: 'said ("tak")', list: [] },
      { label: "Unknowns", text: "", list: ["one question"] },
    ]);
    expect(parsed.checks[0]?.text).toBe("a step");
  });

  it("strips comments from the title, a row's status and an order, also before the order's label", () => {
    const parsed = parseRoadmap(`# <!-- language: pl -->Alpha v2<!-- /language -->

> - <!-- language: pl -->Release: after the last item<!-- /language -->

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **AB-1** | \`ab-1\` | an outcome | — | autonomous | blocked (<!-- language: pl -->the mail key<!-- /language -->) |
`);
    expect(parsed.title).toBe("Alpha v2");
    expect(parsed.orders).toEqual([{ label: "Release", note: null, text: "after the last item" }]);
    expect(parsed.rows[0]?.status).toEqual({ keyword: "blocked", detail: "the mail key" });
  });
});

describe("parseStatus", () => {
  it("reads an unknown word as its own keyword and an empty cell as unknown", () => {
    expect(parseStatus("waiting (owner)")).toEqual({ keyword: "waiting", detail: "owner" });
    expect(parseStatus("")).toEqual({ keyword: "unknown", detail: null });
    expect(parseStatus("done_code (2026-11-23; waiting: release)")).toEqual({ keyword: "done_code", detail: "2026-11-23; waiting: release" });
  });
});

describe("the roadmap's goal", () => {
  it("reads every bold Goal paragraph, label left out, joined by a blank line", () => {
    const parsed = parseRoadmap(
      [
        "# Roadmap notes-v2",
        "",
        "## Order",
        "",
        "**Goal (owner, 2026-11-20).** Notes sync",
        "across every device.",
        "",
        "**Goal, v2 (owner, 2026-11-22).** Notes are shared by link.",
        "",
        "**Framing.** Not a goal.",
      ].join("\n"),
    );
    expect(parsed.goal).toBe("Notes sync across every device.\n\nNotes are shared by link.");
  });

  it("reads the first paragraph under a Goal heading", () => {
    const parsed = parseRoadmap(["# Roadmap notes-v3", "", "## Goal", "", "Notes are searchable.", "", "More text."].join("\n"));
    expect(parsed.goal).toBe("Notes are searchable.");
  });

  it("is null when the roadmap names no goal", () => {
    expect(parseRoadmap("# Roadmap notes-v4: a subtitle\n\n## At a glance\n").goal).toBeNull();
  });
});

describe("the goal of a roadmap", () => {
  it("reads each goal once, two adjacent goal lines and a goal under its heading", () => {
    expect(parseRoadmap("**Goal (a).** First\n**Goal (b).** second\n\ntext\n\n## Goal\n\nThird\nline\n\n## Items\n").goal).toBe("First **Goal (b).** second\n\nThird line");
    expect(parseRoadmap("## Goal\n\n## Items\n").goal).toBeNull();
  });
});

describe("the owner checks of a roadmap", () => {
  it("joins a check's wrapped line that starts with emphasis, and ends the check at a sub-list", () => {
    const text = "## Owner decisions and checks\n- [ ] Give the token\n  **read and write** on it,\n  -5 is no list\n  1. first\n     more\n";
    expect(parseRoadmap(text).checks.map((check) => check.text)).toEqual(["Give the token **read and write** on it, -5 is no list"]);
  });

  it("strips the backticks of a cell that is one code span, and keeps those of a span inside the text", () => {
    const row = (outcome: string) => `## At a glance\n\n| ID | Change ID | Outcome | Prerequisites | Mode | Status |\n| --- | --- | --- | --- | --- | --- |\n| **AL-1** | \`first-change\` | ${outcome} | — | auto | ready |\n`;
    expect(parseRoadmap(row("run `npm test`")).rows[0]).toMatchObject({ changeId: "first-change", outcome: "run `npm test`" });
    expect(parseRoadmap(row("`npm test` runs")).rows[0]?.outcome).toBe("`npm test` runs");
  });

  it("joins a check's wrapped lines and leaves its fields out", () => {
    const text = "## Owner decisions and checks\n- [ ] **AL-1**: set the secret in the production\n  environment\n  - title: Set it\n    here\n- [x] done\n\ntext\n";
    expect(parseRoadmap(text).checks.map((check) => check.text)).toEqual(["**AL-1**: set the secret in the production environment", "done"]);
  });
});

describe("parseRoadmap on a table without rows", () => {
  const HEADER = "| ID | Change | Outcome | Depends on | Mode | Status |\n| --- | :--- | --- | --- | --- | ---: |\n";

  it("tells an empty at-a-glance table from a missing one", () => {
    expect(parseRoadmap(`## At a glance\n\n${HEADER}`).hasEmptyTable).toBe(true);
    expect(parseRoadmap(`## At a glance\r\n\r\n${HEADER.replaceAll("\n", "\r\n")}\r\n## Items\r\n`).hasEmptyTable).toBe(true);
    expect(parseRoadmap("## At a glance\n\nNothing yet.\n").hasEmptyTable).toBe(false);
  });

  it("does not take a table with rows, read or not, for an empty one", () => {
    expect(parseRoadmap(`${HEADER}| **LT-1** | \`a\` | b | — | autonomous | done |\n`).hasEmptyTable).toBe(false);
    expect(parseRoadmap(`${HEADER}| LT-1 | \`a\` | b | — | autonomous | done |\n`)).toMatchObject({ rows: [], hasEmptyTable: false });
    expect(parseRoadmap(`${HEADER}\n| LT-1 | \`a\` | b | — | autonomous | done |\n`).hasEmptyTable).toBe(false);
  });

  it("does not take another empty table, or a header without its separator, for the at-a-glance one", () => {
    expect(parseRoadmap("| Slice | Items | Size |\n| --- | --- | --- |\n").hasEmptyTable).toBe(false);
    expect(parseRoadmap("| ID | Change | Status |\n").hasEmptyTable).toBe(false);
  });
});
