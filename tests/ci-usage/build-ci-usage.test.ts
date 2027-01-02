import { describe, expect, it } from "vitest";
import type { Coverage, WorkflowMinutes } from "../../modules/ci-usage/usage.ts";
import { buildCiUsage, type BuildCiUsageInput } from "../../src/ci-usage/build-ci-usage.ts";
import { getCiUsageSettings, getThresholds } from "../../src/ci-usage/ci-usage-settings.ts";

/** Ten of the month's thirty days have passed. */
const NOW = new Date("2026-11-11T00:00:00Z");

function covered(key: string, overrides: Partial<Coverage> = {}): Coverage {
  return { key, status: "ok", isPrivate: true, sweptAt: NOW, readAt: NOW, ...overrides };
}

function minutes(key: string, overrides: Partial<WorkflowMinutes> = {}): WorkflowMinutes {
  return { key, workflowPath: ".github/workflows/ci.yml", workflowName: "ci", provider: "ubicloud", usdPerMinute: 0.00125, minutes: 10_000, ...overrides };
}

function build(overrides: Partial<BuildCiUsageInput> = {}) {
  const keys = ["example-org/alpha-app", "example-org/beta-app"];
  return buildCiUsage({
    projects: keys.map((key) => ({ key, fullName: key })),
    minutes: [],
    coverage: keys.map((key) => covered(key)),
    invoice: null,
    crossed: [],
    settings: { budgetUsd: 50, githubIncludedUsd: 12 },
    now: NOW,
    ...overrides,
  });
}

const GITHUB = { provider: "github-hosted", usdPerMinute: 0.006 } as const;

describe("the month's CI cost", () => {
  it("prices Ubicloud minutes with the machine's overhead, less the monthly credit", () => {
    const usage = build({ minutes: [minutes("example-org/alpha-app")] });

    // 10,000 × 0.00125 × 1.17 = 14.625, less 2.50.
    expect(usage).toMatchObject({ month: "2026-11", spentUsd: 12.13, remainingUsd: 37.87, minutes: 10_000, ubicloud: { source: "estimate", invoiceFailure: null } });
  });

  it("forecasts the month by scaling the use before it takes the credit off", () => {
    // 14.625 × 3 − 2.50, not (14.625 − 2.50) × 3.
    expect(build({ minutes: [minutes("example-org/alpha-app")] }).forecastUsd).toBe(41.38);
  });

  it("forecasts nothing before a full day has passed, nor before the first read", () => {
    const early = new Date("2026-11-01T23:59:59Z");
    expect(build({ now: early, coverage: [covered("example-org/alpha-app", { readAt: early })] }).forecastUsd).toBeNull();
    expect(build({ coverage: [] })).toMatchObject({ forecastUsd: null, readAt: null, spentUsd: 0 });
  });

  it("charges private repositories only what passes their account's allowance, one allowance per account", () => {
    const usage = build({
      projects: ["example-org/alpha-app", "example-org/beta-app", "other-org/gamma-app"].map((key) => ({ key, fullName: key })),
      minutes: [minutes("example-org/alpha-app", { ...GITHUB, minutes: 3_000 }), minutes("example-org/beta-app", { ...GITHUB, minutes: 1_000 }), minutes("other-org/gamma-app", { ...GITHUB, minutes: 2_000 })],
    });

    // example-org used 24 USD against 12; other-org used exactly its 12.
    expect(usage.spentUsd).toBe(12);
    expect(usage.projects.map(({ project, usd }) => [project, usd])).toEqual([
      ["example-org/alpha-app", 9],
      ["example-org/beta-app", 3],
      ["other-org/gamma-app", 0],
    ]);
  });

  it("counts public repositories, Dependabot and Pages minutes as free", () => {
    const usage = build({
      minutes: [
        minutes("example-org/alpha-app", { ...GITHUB, minutes: 50_000 }),
        minutes("example-org/beta-app", { ...GITHUB, minutes: 50_000, workflowPath: "dynamic/dependabot/dependabot-updates" }),
        minutes("example-org/beta-app", { ...GITHUB, minutes: 50_000, workflowPath: "dynamic/pages/pages-build-deployment" }),
      ],
      coverage: [covered("example-org/alpha-app", { isPrivate: false }), covered("example-org/beta-app")],
    });

    expect(usage).toMatchObject({ spentUsd: 0, minutes: 150_000, forecastUsd: 0 });
  });

  it("takes Ubicloud's own invoice over the estimate and shares it between the projects by their use", () => {
    const usage = build({
      minutes: [minutes("example-org/alpha-app", { minutes: 3_000 }), minutes("example-org/beta-app", { minutes: 1_000 })],
      invoice: { kind: "read", grossUsd: 22.5, netUsd: 20 },
    });

    expect(usage).toMatchObject({ spentUsd: 20, forecastUsd: 65, ubicloud: { source: "invoice", invoiceFailure: null }, unassignedUsd: 0 });
    expect(usage.projects.map(({ usd }) => usd)).toEqual([15, 5]);
  });

  it("says what Ubicloud billed while no watched project ran a job there", () => {
    expect(build({ invoice: { kind: "read", grossUsd: 10, netUsd: 7.5 } })).toMatchObject({ spentUsd: 7.5, unassignedUsd: 7.5 });
  });

  it("estimates and names the reason when the invoice could not be read", () => {
    const usage = build({ minutes: [minutes("example-org/alpha-app")], invoice: { kind: "failed", reason: "refused" } });
    expect(usage).toMatchObject({ spentUsd: 12.13, ubicloud: { source: "estimate", invoiceFailure: "refused" } });
  });

  it("goes on counting past the budget", () => {
    const usage = build({ minutes: [minutes("example-org/alpha-app", { minutes: 50_000 })], crossed: [{ usd: 50, crossedAt: NOW }] });
    expect(usage).toMatchObject({ spentUsd: 70.63, remainingUsd: -20.63 });
    expect(usage.thresholds).toEqual([10, 20, 30, 40, 50].map((usd) => ({ usd, crossedAt: usd === 50 ? NOW : null })));
  });

  it("lists the ten most expensive workflows, a workflow's runners together", () => {
    const many = Array.from({ length: 11 }, (_, index) => minutes("example-org/beta-app", { workflowPath: `w${String(index)}.yml`, workflowName: `w${String(index)}`, minutes: 1_000 + index }));
    const usage = build({ minutes: [...many, minutes("example-org/alpha-app", { minutes: 1_500 }), minutes("example-org/alpha-app", { minutes: 1_500, usdPerMinute: 0.0025 })] });

    expect(usage.workflows).toHaveLength(10);
    expect(usage.workflows[0]).toMatchObject({ project: "example-org/alpha-app", workflow: "ci", minutes: 3_000 });
    expect(usage.workflows.map(({ workflow }) => workflow)).not.toContain("w0");
  });

  it("names the projects whose month is not fully read", () => {
    const usage = build({ coverage: [covered("example-org/alpha-app", { status: "partial" })] });
    expect(usage.incompleteProjects).toEqual(["example-org/alpha-app", "example-org/beta-app"]);
    expect(usage.projects.map(({ coverage }) => coverage)).toEqual(["partial", "not_read"]);
  });
});

describe("the CI cost settings", () => {
  it("default to 50 USD a month and the allowance of GitHub's free plans", () => {
    expect(getCiUsageSettings({ CI_BUDGET_USD: " ", CI_GITHUB_INCLUDED_USD: undefined })).toEqual({ budgetUsd: 50, githubIncludedUsd: 12 });
    expect(getCiUsageSettings({ CI_BUDGET_USD: "80", CI_GITHUB_INCLUDED_USD: "0" })).toEqual({ budgetUsd: 80, githubIncludedUsd: 0 });
  });

  it.each(["0", "-1", "many", "Infinity", "1000001"])("refuse the budget %j at start", (value) => {
    expect(() => getCiUsageSettings({ CI_BUDGET_USD: value })).toThrow("CI_BUDGET_USD must be a number from 1 to 1000000");
  });

  it("signal each fifth of the budget", () => {
    expect(getThresholds(50)).toEqual([10, 20, 30, 40, 50]);
    expect(getThresholds(33)).toEqual([6.6, 13.2, 19.8, 26.4, 33]);
  });
});
