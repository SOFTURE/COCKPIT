import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { CiUsage } from "../../src/ci-usage/build-ci-usage.ts";
import { CiBudgetNotice } from "../../src/ci-usage/ci-budget-notice.tsx";
import { CiUsageSection } from "../../src/ci-usage/ci-usage-section.tsx";
import { FIXTURE_CI_USAGE } from "../mcp/cockpit-fixture.ts";

const toText = (markup: string): string => markup.replace(/<[^>]+>/g, " ").replace(/[\s\u00a0]+/g, " ");

function renderSection(overrides: Partial<CiUsage> = {}, locale: "en" | "pl" = "en"): string {
  return toText(renderToStaticMarkup(<CiUsageSection usage={{ ...FIXTURE_CI_USAGE, ...overrides }} copy={getMessages(locale).ciUsage} locale={locale} formatTime={() => "10 Nov, 12:30"} />));
}

function renderNotice(thresholdUsd: number): string {
  return toText(renderToStaticMarkup(<CiBudgetNotice notice={{ month: "2026-11", thresholdUsd, budgetUsd: 50 }} copy={getMessages("en").ciUsage} locale="en" action={() => Promise.resolve()} />));
}

describe("the CI cost section", () => {
  it("shows what is spent, left and ahead, where the cost comes from and which project is missing", () => {
    const text = renderSection();
    expect(text).toContain("CI cost in November 2026");
    expect(text).toContain("USD 12.13");
    expect(text).toContain("Left USD 37.87");
    expect(text).toContain("Thresholds passed: USD 10.00. The Ubicloud cost is an estimate from its price list.");
    expect(text).toContain("the real cost may be higher: example-org/beta-app.");
  });

  it("says how far the cost is over the budget", () => {
    const text = renderSection({ spentUsd: 70.63, remainingUsd: -20.63 });
    expect(text).toContain("Over the budget USD 20.63");
  });

  it("explains a missing forecast and a refused invoice", () => {
    const text = renderSection({ forecastUsd: null, ubicloud: { source: "estimate", invoiceFailure: "refused" } });
    expect(text).toContain("After the first day");
    expect(text).toContain("Ubicloud refused the API key or the project id.");
  });

  it("speaks Polish", () => {
    expect(renderSection({}, "pl")).toContain("Koszt CI: listopad 2026");
  });
});

describe("the CI budget notice", () => {
  it("names the threshold, the budget and the month", () => {
    expect(renderNotice(10)).toContain("CI passed USD 10.00 of the USD 50.00 budget in November 2026");
  });

  it("says the whole budget is used at the last threshold", () => {
    expect(renderNotice(50)).toContain("The whole monthly budget is used. Nothing was stopped");
  });
});
