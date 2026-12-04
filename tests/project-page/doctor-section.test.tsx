// The doctor's run is one list row like every CI run: the title on the left, the result badge on the right, and the row
// itself opens the run. No loose "Open the run" link and no badge carrying a whole sentence.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { DoctorFindings } from "../../src/project-page/history/build-history.ts";
import { DoctorSection } from "../../src/project-page/history/history-sections.tsx";
import { getRowPart } from "../support/row-markup.ts";

const COPY = getMessages("en").projectHistory;
const RUN = "https://forge.example.test/checks/111";

function render(doctor: DoctorFindings): string {
  return renderToStaticMarkup(<DoctorSection block={{ status: "ok", value: doctor }} copy={COPY} forgeHint="opens GitHub in a new tab" />);
}

describe("the doctor's run row", () => {
  it.each([
    ["ok", "Passed", "success"],
    ["pending", "Running", "muted"],
  ] as const)("a %s doctor is one row with the %s badge that opens the run", (kind, word, tone) => {
    const markup = render({ kind, url: RUN });
    expect(markup).toContain('aria-label="The doctor&#x27;s run"');
    expect(markup.split("data-doctor-run=").length - 1).toBe(1);
    expect(markup).toContain("Latest commit on the main branch");
    expect(getRowPart(markup, "side")).toContain(`>${word}<`);
    expect(markup).toMatch(new RegExp(`data-tone="${tone}"[^>]*data-doctor-state="${kind}"|data-doctor-state="${kind}"[^>]*data-tone="${tone}"`));
    expect(markup).toContain(`href="${RUN}"`);
    expect(markup).toContain('target="_blank"');
    expect(markup).not.toContain("Open the run");
    expect(markup).not.toContain("head of the main branch");
  });

  it("a failing doctor shows its Failed row, then its findings and how many more the run lists", () => {
    const markup = render({
      kind: "failing",
      url: RUN,
      total: 3,
      findings: [{ code: "roadmap-left", file: "context/foundation/roadmap.md", message: "A roadmap is left after its archive." }],
    });
    expect(markup).toMatch(/data-doctor-state="failing"/);
    expect(markup).toContain(">Failed<");
    expect(markup.indexOf("data-doctor-run=")).toBeLessThan(markup.indexOf('data-finding="roadmap-left"'));
    expect(markup).toContain('aria-label="Doctor findings, with their codes and files"');
    expect(markup).toContain("context/foundation/roadmap.md");
    expect(markup).toContain("2 more findings are listed only in the run.");
    expect(markup).not.toContain("Open the run");
  });

  it("a failing doctor without findings says its log has the reason", () => {
    const markup = render({ kind: "failing", url: RUN, total: null, findings: [] });
    expect(markup).toContain("It listed no findings: its log in the run says why it failed.");
    expect(markup).not.toContain("Doctor findings, with their codes and files");
  });

  it("a run without an address is a row that opens nothing", () => {
    const markup = render({ kind: "ok", url: null });
    expect(markup).toContain(">Passed<");
    expect(markup).not.toContain("href=");
  });

  it("a project without the doctor's job says so in one line", () => {
    const markup = render({ kind: "missing" });
    expect(markup).toContain("No context-doctor check run on the head of the main branch.");
    expect(markup).not.toContain("data-doctor-run=");
  });
});
