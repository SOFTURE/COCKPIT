// The local PageLayout renders the theme's PageLayout (@softure-ai/theme-notion 0.31): one wrapper for every screen.
// A page's status (how fresh its data is) sits on the actions row, on the right of the actions.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageLayout } from "../../src/shell/page-layout.tsx";

describe("the page layout", () => {
  it("renders the theme's full-width page layout with the header and the sections", () => {
    const markup = renderToStaticMarkup(
      <PageLayout title="Fictional screen" description="A fictional description">
        <section>First section</section>
      </PageLayout>,
    );
    expect(markup).toMatch(/^<div data-slot="page-layout" data-width="full"/);
    expect(markup).toContain("Fictional screen");
    expect(markup).toContain("A fictional description");
    expect(markup).toContain("<section>First section</section>");
  });

  it("puts the status on the actions row, after the actions and pushed to the right", () => {
    const markup = renderToStaticMarkup(
      <PageLayout title="Fictional screen" actions={<a href="/history">History</a>} status={<span>Read today</span>} />,
    );
    const row = markup.match(/<div data-slot="page-actions-row"[^>]*>(.*)<\/div><\/div><\/header>/);
    expect(row).not.toBeNull();
    const inner = row?.[1] ?? "";
    expect(inner.indexOf("History")).toBeGreaterThanOrEqual(0);
    expect(inner.indexOf("History")).toBeLessThan(inner.indexOf("Read today"));
    expect(markup).toMatch(/<div data-slot="page-status" class="[^"]*\bms-auto\b[^"]*"><span>Read today<\/span><\/div>/);
  });

  it("keeps the theme's header unchanged when there is no status", () => {
    const markup = renderToStaticMarkup(<PageLayout title="Fictional screen" actions={<a href="/history">History</a>} />);
    expect(markup).not.toContain("page-actions-row");
    expect(markup).not.toContain("page-status");
    expect(markup).toContain('<a href="/history">History</a>');
  });

  it("shows the status alone on the row when the page has no actions", () => {
    const markup = renderToStaticMarkup(<PageLayout title="Fictional screen" status={<span>Read today</span>} />);
    expect(markup).toContain('data-slot="page-actions-row"');
    expect(markup).toContain("<span>Read today</span>");
    expect(markup).not.toContain('data-slot="page-actions"');
  });

  it("puts the actions on the title's row from md up with title-row, and leaves the header plain by default", () => {
    const plain = renderToStaticMarkup(<PageLayout title="Fictional screen" actions={<a href="/history">History</a>} />);
    expect(plain).toMatch(/<header data-slot="page-header" class="flex flex-col">/);
    const titleRow = renderToStaticMarkup(<PageLayout title="Fictional screen" actionsPlacement="title-row" actions={<a href="/history">History</a>} />);
    // The markup escapes `&` and `>` in the class names.
    const header = /<header data-slot="page-header" class="([^"]*)">/.exec(titleRow)?.[1] ?? "";
    expect(header).toContain("md:grid");
    expect(header).toContain("md:[&amp;&gt;:last-child]:col-start-2");
    expect(header).toContain("md:[&amp;&gt;:last-child]:row-start-1");
    // The actions are the header's last child, so the grid moves exactly them.
    expect(titleRow).toMatch(/<a href="\/history">History<\/a><\/div><\/header>/);
  });

  it("puts the title-row actions on the second row when crumbs sit above the title", () => {
    const markup = renderToStaticMarkup(
      <PageLayout title="Fictional screen" crumbs={[{ label: "Inbox", href: "/inbox" }, { label: "Fictional screen" }]} actionsPlacement="title-row" actions={<a href="/history">History</a>} />,
    );
    expect(markup).toContain("md:[&amp;&gt;:last-child]:row-start-2");
    expect(markup).not.toContain("row-start-1");
  });

  it("leaves the header plain with title-row when there is nothing to place", () => {
    const markup = renderToStaticMarkup(<PageLayout title="Fictional screen" actionsPlacement="title-row" />);
    expect(markup).toMatch(/<header data-slot="page-header" class="flex flex-col">/);
  });
});
