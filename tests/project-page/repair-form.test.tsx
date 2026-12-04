// RP-2: the Error card's one primary action asks the project to fix itself; while a repair issue is open it is the
// link to that issue instead. Promote keeps its own words through the same control.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { ErrorTab } from "../../src/project-page/error-tab.tsx";
import { RepairForm } from "../../src/project-page/repair-form.tsx";
import { createTimeFormatter } from "../../src/projects/format-time.ts";
import { PromoteForm } from "../../src/roadmap/promote-form.tsx";
import type { IssueFormState } from "../../src/shell/issue-form-state.ts";

const en = getMessages("en");
const pl = getMessages("pl");
const action = (): Promise<IssueFormState> => Promise.resolve({ status: "idle" });
const KEY = "example-org/broken-app";
const ISSUE_URL = "https://forge.example.test/example-org/broken-app/issues/3";

function renderTab(form: React.ReactNode): string {
  return renderToStaticMarkup(
    <ErrorTab
      reasons={[{ reason: "unhealthy", firing: ["Errors"] }]}
      copy={{ projectPage: en.projectPage, overview: en.overview, scan: en.scan }}
      formatTime={createTimeFormatter("en", "Europe/Warsaw")}
      productionHref={`/projects/${KEY}?tab=production`}
      action={form}
    />,
  );
}

describe("RepairForm", () => {
  it("is the Error card's primary button, full width under the title on a phone, while no repair is open", () => {
    const html = renderTab(<RepairForm copy={en.projectPage.errorTab.repair} repositoryKey={KEY} projectName={KEY} open={null} action={action} />);

    expect(html).toMatch(/<button[^>]*data-repair=""[^>]*>.*Ask the project to fix it<\/button>/);
    expect(html).toMatch(/<button[^>]*data-variant="default"[^>]*data-repair=""|<button[^>]*data-repair=""[^>]*data-variant="default"/);
    expect(html).toContain("max-sm:w-full");
    expect(html).toContain("max-sm:justify-self-stretch");
    expect(html).not.toContain("data-repair-issue");
  });

  it("is the open repair issue's link instead of the button while one is open", () => {
    const html = renderTab(
      <RepairForm copy={en.projectPage.errorTab.repair} repositoryKey={KEY} projectName={KEY} open={{ number: 3, url: ISSUE_URL, title: "t" }} action={action} />,
    );

    const link = /<a [^>]*data-repair-issue=""[^>]*>/.exec(html)?.[0] ?? "";
    expect(link).toContain(`href="${ISSUE_URL}"`);
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noreferrer"');
    expect(html).toMatch(/data-repair-issue="">Repair already asked · issue #3<span/);
    expect(html).not.toContain("data-repair=\"\"");
  });

  it("speaks Polish with the Polish dictionary", () => {
    const html = renderToStaticMarkup(<RepairForm copy={pl.projectPage.errorTab.repair} repositoryKey={KEY} projectName={KEY} open={null} action={action} />);
    expect(html).toContain(pl.projectPage.errorTab.repair.button);
    expect(html).not.toContain(en.projectPage.errorTab.repair.button);
  });
});

describe("PromoteForm through the shared control", () => {
  const props = { copy: en.roadmapView.promote, repositoryKey: KEY, projectName: KEY, slug: "later", roadmapName: "later", action } as const;

  it("keeps an item's outline button named by its item, with its label hidden on a phone", () => {
    const html = renderToStaticMarkup(<PromoteForm {...props} itemId="LT-1" sent={null} />);
    expect(html).toContain('aria-label="Promote LT-1 to work"');
    expect(html).toContain('data-promote="LT-1"');
    expect(html).toContain('<span class="hidden sm:inline">Promote to work</span>');
    expect(html).not.toContain("max-sm:w-full");
  });

  it("keeps a sent item's compact link", () => {
    const html = renderToStaticMarkup(<PromoteForm {...props} itemId="LT-1" sent={{ text: "Sent to work · issue #1", url: ISSUE_URL, number: 1 }} />);
    expect(html).toContain('aria-label="Sent to work · issue #1"');
    expect(html).toContain("data-promoted");
    expect(html).toContain('<span class="sm:hidden">#1</span>');
  });
});

describe("SectionCard with its action under the title on a phone", () => {
  it("gives the title and its line the full width above the action, so they never share a row with it", () => {
    const html = renderTab(<RepairForm copy={en.projectPage.errorTab.repair} repositoryKey={KEY} projectName={KEY} open={null} action={action} />);
    expect(html).toMatch(/data-slot="card-title" class="[^"]*max-sm:col-span-2/);
    expect(html).toMatch(/data-slot="card-description" class="[^"]*max-sm:col-span-2/);
  });
});
