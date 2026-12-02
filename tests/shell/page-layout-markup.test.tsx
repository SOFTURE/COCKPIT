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
});
