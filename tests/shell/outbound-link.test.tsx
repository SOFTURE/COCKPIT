// BD-3: every link that leaves COCKPIT goes through one shared link. A link to the forge carries the GitHub mark and
// says "opens GitHub in a new tab"; a link to any other site (Grafana, the deployed site, a session) keeps the
// external-link icon; in-app links carry neither. No file writes its own new-tab anchor.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { getMessages } from "../../messages/index.ts";
import { ActionLink } from "../../src/shell/action-link.tsx";
import { renderInlineMarkdown } from "../../src/shell/inline-markdown.tsx";
import { isForgeUrl, OutboundLink, OutboundLinkMark, OutboundLinkProvider } from "../../src/shell/outbound-link.tsx";

const ROOT = path.join(import.meta.dirname, "../..");
const FORGE_WEB_URL = "https://forge.example.test";
const PL = getMessages("pl").forgeLink;
const ISSUE_URL = "https://forge.example.test/example-org/app/issues/12";
const GRAFANA_URL = "https://grafana.example.test/alerting/list";

function renderInApp(node: React.ReactNode): string {
  return renderToStaticMarkup(
    <OutboundLinkProvider forgeWebUrl={FORGE_WEB_URL} forgeHint={PL.hint} newTabHint={PL.newTabHint}>
      {node}
    </OutboundLinkProvider>,
  );
}

function findSources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return findSources(full);
    }
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("isForgeUrl", () => {
  it("is true for github.com and for the configured forge's origin", () => {
    expect(isForgeUrl("https://github.com/example-org/app/pull/3", FORGE_WEB_URL)).toBe(true);
    expect(isForgeUrl(ISSUE_URL, FORGE_WEB_URL)).toBe(true);
  });

  it("is false for another site, a lookalike host, a relative path and text that is no address", () => {
    expect(isForgeUrl(GRAFANA_URL, FORGE_WEB_URL)).toBe(false);
    expect(isForgeUrl("https://github.com.example.test/x", FORGE_WEB_URL)).toBe(false);
    expect(isForgeUrl("/inbox", FORGE_WEB_URL)).toBe(false);
    expect(isForgeUrl("not a url", "also not a url")).toBe(false);
  });
});

describe("OutboundLink", () => {
  it("opens a forge link in a new tab without a referrer, with the GitHub mark and the Polish forge hint", () => {
    const markup = renderInApp(<OutboundLink href={ISSUE_URL}>#12</OutboundLink>);
    expect(markup).toMatch(new RegExp(`^<a [^>]*target="_blank"[^>]*rel="noreferrer"[^>]*href="${ISSUE_URL}"`));
    expect(markup).toContain('data-slot="github-icon"');
    expect(markup).toContain('data-outbound-mark="forge"');
    expect(markup).not.toContain("lucide-external-link");
    expect(markup).toContain(`<span class="sr-only"> (${PL.hint})</span>`);
  });

  it("keeps the external-link icon and the generic hint for a link to another site", () => {
    const markup = renderInApp(<OutboundLink href={GRAFANA_URL}>Alerts</OutboundLink>);
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain("lucide-external-link");
    expect(markup).toContain('data-outbound-mark="web"');
    expect(markup).not.toContain('data-slot="github-icon"');
    expect(markup).toContain(`<span class="sr-only"> (${PL.newTabHint})</span>`);
  });

  it("treats only github.com as the forge without the app's provider", () => {
    expect(renderToStaticMarkup(<OutboundLink href="https://github.com/a/b">b</OutboundLink>)).toContain('data-slot="github-icon"');
    expect(renderToStaticMarkup(<OutboundLink href={ISSUE_URL}>#12</OutboundLink>)).not.toContain('data-slot="github-icon"');
  });

  it("draws the mark at the theme's 14 px text-link size and keeps the caller's data attributes", () => {
    const markup = renderInApp(
      <OutboundLink href={ISSUE_URL} data-card-issue="12">
        #12
      </OutboundLink>,
    );
    expect(markup).toContain('data-card-issue="12"');
    expect(markup).toMatch(/data-slot="external-text-link-icon"[^>]*class="[^"]*\*:size-3\.5/);
  });
});

describe("OutboundLinkMark and ActionLink", () => {
  it("puts the GitHub mark before an external action's text, with the forge hint", () => {
    const markup = renderInApp(
      <ActionLink href="https://forge.example.test/example-org/app" isExternal>
        Repository
      </ActionLink>,
    );
    expect(markup).toMatch(/target="_blank"[^>]*rel="noreferrer"|rel="noreferrer"[^>]*target="_blank"/);
    expect(markup.indexOf('data-slot="github-icon"')).toBeLessThan(markup.indexOf("Repository"));
    expect(markup).toContain(`(${PL.hint})`);
  });

  it("draws the external-link icon for a button to another site", () => {
    const markup = renderInApp(<OutboundLinkMark href={GRAFANA_URL} />);
    expect(markup).toContain("lucide-external-link");
    expect(markup).not.toContain('data-slot="github-icon"');
  });
});

describe("renderInlineMarkdown", () => {
  it("marks only the links that point to the forge", () => {
    const markup = renderInApp(<>{renderInlineMarkdown(`See [the PR](${ISSUE_URL}) and [the dashboard](${GRAFANA_URL}).`)}</>);
    const links = markup.match(/<a [\s\S]*?<\/a>/g) ?? [];
    expect(links).toHaveLength(2);
    expect(links[0]).toContain('data-slot="github-icon"');
    expect(links[1]).not.toContain('data-slot="github-icon"');
    expect(links[1]).toContain("lucide-external-link");
  });
});

describe("one outbound link", () => {
  it("leaves no hand-written new-tab anchor in the app: every one goes through the outbound link or its anchor", () => {
    const offenders = [...findSources(path.join(ROOT, "src")), ...findSources(path.join(ROOT, "app"))]
      .filter((file) => !file.endsWith(path.join("shell", "outbound-anchor.ts")))
      .filter((file) => /target=["{]|target:\s*"_blank"/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(ROOT, file));
    expect(offenders).toEqual([]);
  });
});
