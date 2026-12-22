// A site a hosting platform deploys (no deploy workflow) on the Deploys page and on its page's Production tab: the
// platform's name instead of the last release, the commit live in production with a link to the site, and the last
// deployment with a link to it on the platform and no verification step.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import { DeployDetails } from "../../src/adapters/deploy/deploy-details.tsx";
import type { ShownDeployState } from "../../src/adapters/deploy/deploy-state.ts";
import { getDeployView } from "../../src/adapters/deploy/deploy-view.ts";
import { DeploysList } from "../../src/adapters/deploy/deploys-list.tsx";
import { getDeployRows } from "../../src/adapters/deploy/deploys-view.ts";
import { createGroupCollator } from "../../src/projects/group-projects.ts";

const KEY = "example-org/lambda-site";
const LOG_URL = "https://platform.example.test/example-org/lambda-site/32";
const SITE_URL = "https://lambda-site-32.platform.example.test";
const TIME = "Nov 30, 2026, 11:01 AM";

const LIVE: ShownDeployState = {
  production: { version: "b2b2b2b", at: "2026-11-30T10:01:00Z" },
  last: { result: "passed", version: "b2b2b2b", verify: null, failedStep: null, url: LOG_URL, at: "2026-11-30T10:01:00Z" },
  waiting: null,
  platform: { name: "Vercel", siteUrl: SITE_URL },
};

function stored(value: ShownDeployState): StoredAdapterRead {
  return { key: KEY, adapter: "deploy", readAt: new Date("2026-11-30T10:05:00Z"), status: "value", value };
}

function renderList(value: ShownDeployState, language: "en" | "pl" = "en"): string {
  const messages = getMessages(language);
  const rows = getDeployRows([{ key: KEY, fullName: KEY, groupId: null }], [stored(value)]);
  return renderToStaticMarkup(
    <DeploysList
      rows={rows}
      groups={[]}
      collator={createGroupCollator(language)}
      copy={{ deploys: messages.deploys, deploy: messages.deploy, sections: messages.projectGroupSections }}
      formatTime={() => TIME}
    />,
  );
}

function renderDetails(value: ShownDeployState, language: "en" | "pl" = "en"): string {
  const messages = getMessages(language);
  return renderToStaticMarkup(<DeployDetails deploy={getDeployView([stored(value)], KEY)} copy={messages.deploy} formatTime={() => TIME} />);
}

function textOf(html: string, attribute: string): string | null {
  const match = new RegExp(`${attribute}[^>]*>([^<]*)<`).exec(html);
  return match?.[1] ?? null;
}

describe("a platform-deployed site on the Deploys page", () => {
  it("names the platform, the commit in production and links its last deployment, without release or secrets lines", () => {
    const html = renderList(LIVE);
    expect(textOf(html, 'data-deploy-platform="Vercel"')).toBe("Vercel");
    expect(html).not.toContain("data-deploy-release");
    expect(textOf(html, 'data-deploy-production="known"')).toBe("In production: b2b2b2b");
    expect(html).toContain(`href="${LOG_URL}"`);
    expect(html).toContain(`Last deploy ${TIME}`);
    expect(html).not.toContain("data-deploy-secrets");
    expect(html).not.toContain("data-deploy-merged");
    expect(html).not.toContain("The next scan reads what waits for this deploy.");
  });

  it("calls an unnamed platform a hosting platform, in Polish too", () => {
    const unnamed = { ...LIVE, platform: { name: null, siteUrl: null } };
    expect(textOf(renderList(unnamed), 'data-deploy-platform="unnamed"')).toBe("Hosting platform");
    expect(textOf(renderList(unnamed, "pl"), 'data-deploy-platform="unnamed"')).toBe("Platforma hostingowa");
  });
});

describe("a platform-deployed site on its Production tab", () => {
  it("shows the live commit with a link to the site and the platform's name", () => {
    const html = renderDetails(LIVE);
    expect(textOf(html, 'data-deploy-version="production"')).toBe("b2b2b2b");
    expect(html).toContain(`href="${SITE_URL}"`);
    expect(html).toContain("Open the site");
    expect(textOf(html, 'data-deploy-platform="Vercel"')).toBe("Deployed by Vercel from the main branch");
  });

  it("links the last deployment on the platform and shows no verification step", () => {
    const html = renderDetails(LIVE);
    expect(html).toContain("Open the deployment");
    expect(html).not.toContain("Open the run");
    expect(html).toContain('data-deploy-result="passed"');
    expect(html).not.toContain("data-deploy-verify");
  });

  it("says no production deployment succeeded yet while the first one fails", () => {
    const failing: ShownDeployState = { ...LIVE, production: null, last: { ...LIVE.last, result: "failed" }, platform: { name: "Vercel", siteUrl: null } };
    const html = renderDetails(failing, "pl");
    const copy = getMessages("pl").deploy;
    expect(html).toContain(copy.platformProductionUnknownHint);
    expect(html).not.toContain(copy.openSite);
    expect(html).toContain('data-deploy-result="failed"');
  });
});
