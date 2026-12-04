// BD-2: a list row that opens the forge shows the GitHub mark where an in-app row shows its chevron, opens a new tab
// without a referrer and says so to assistive technology; rows inside COCKPIT keep the chevron.
import { ListEntry, ListItem } from "@softure-ai/theme-notion";
import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { AppLink } from "../../src/shell/app-link.tsx";
import { getForgeRowLink } from "../../src/shell/forge-row-link.tsx";
import { RunRow } from "../../src/shell/run-row.tsx";

const ROOT = path.resolve(import.meta.dirname, "../..");
const HINT = getMessages("en").forgeLink.hint;
const RUN_URL = "https://forge.example.test/runs/ci-1";

function renderRow(entry: React.ReactNode): string {
  return renderToStaticMarkup(<ListItem>{entry}</ListItem>);
}

function readArrow(markup: string): string {
  const match = /<span data-slot="list-entry-arrow"[^>]*>.*?<\/span>/.exec(markup);
  expect(match, "the row draws its trailing icon").not.toBeNull();
  return match?.[0] ?? "";
}

describe("getForgeRowLink", () => {
  it("opens the forge in a new tab without a referrer and shows the GitHub mark instead of the chevron", () => {
    const markup = renderRow(<ListEntry title="#12 Fix the login" {...getForgeRowLink(RUN_URL, HINT)} />);
    expect(markup).toMatch(new RegExp(`<a [^>]*href="${RUN_URL}"[^>]*target="_blank"[^>]*rel="noreferrer"`));
    const arrow = readArrow(markup);
    expect(arrow).toContain("data-external");
    expect(arrow).toContain('data-slot="github-icon"');
    expect(arrow).not.toContain("lucide-chevron-right");
  });

  it("names GitHub and the new tab in the link's accessible name", () => {
    const markup = renderRow(<ListEntry title="#12 Fix the login" {...getForgeRowLink(RUN_URL, HINT)} />);
    expect(HINT).toBe("opens GitHub in a new tab");
    expect(markup).toContain('#12 Fix the login<span class="sr-only"> (opens GitHub in a new tab)</span></a>');
  });

  it("takes the Polish hint from the Polish copy", () => {
    const markup = renderRow(<ListEntry title="#12" {...getForgeRowLink(RUN_URL, getMessages("pl").forgeLink.hint)} />);
    expect(markup).toContain('<span class="sr-only"> (otwiera GitHub w nowej karcie)</span>');
  });

  it("leaves a row inside COCKPIT with its chevron and no mark", () => {
    const markup = renderRow(<ListEntry title="Roadmap" href="/projects/example-org/alpha-app" linkComponent={AppLink} />);
    const arrow = readArrow(markup);
    expect(arrow).toContain("lucide-chevron-right");
    expect(arrow).not.toContain("data-external");
    expect(arrow).not.toContain("github-icon");
    expect(markup).not.toContain('target="_blank"');
  });
});

describe("RunRow", () => {
  it("opens the run on the forge with the GitHub mark", () => {
    const markup = renderToStaticMarkup(<RunRow title="Started 13:00" url={RUN_URL} result="passed" resultLabel="Passed" forgeHint={HINT} />);
    expect(markup).toMatch(/target="_blank"[^>]*rel="noreferrer"/);
    expect(readArrow(markup)).toContain('data-slot="github-icon"');
  });

  it("draws no link and no mark for a run without an address", () => {
    const markup = renderToStaticMarkup(<RunRow title="Started 13:00" url={null} result="passed" resultLabel="Passed" forgeHint={HINT} />);
    expect(markup).not.toContain("<a ");
    expect(markup).not.toContain("list-entry-arrow");
    expect(markup).not.toContain("github-icon");
  });
});

describe("forge rows app-wide", () => {
  it.each(["src/shell/run-row.tsx", "src/project-page/history/history-sections.tsx", "src/routines/fired-issue-row.tsx"])(
    "%s opens the forge through the shared forge row link",
    (file) => {
      const source = readFileSync(path.join(ROOT, file), "utf8");
      expect(source).toContain("getForgeRowLink(");
      expect(source).not.toContain("ExternalRowLink");
      expect(source).not.toMatch(/target="_blank"/);
    },
  );
});
