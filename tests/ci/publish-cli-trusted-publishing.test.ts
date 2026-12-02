import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const PUBLISH_WORKFLOW = readFileSync(".github/workflows/publish-cli.yml", "utf8");

/** The workflow without its comment lines, so the header's prose never satisfies or breaks an assertion. */
function getWorkflowCode(workflow: string): string {
  return workflow
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");
}

const CODE = getWorkflowCode(PUBLISH_WORKFLOW);

describe("publish-cli publishes through npm trusted publishing", () => {
  it("uses no npm token", () => {
    expect(CODE).not.toContain("NODE_AUTH_TOKEN");
    expect(CODE).not.toContain("NPM_TOKEN");
    expect(CODE).not.toContain("secrets.");
  });

  it("raises npm to a version that supports trusted publishing before it publishes", () => {
    const upgrade = CODE.indexOf("run: npm install --global npm@^11.5.1");
    const publish = CODE.indexOf("run: npm publish --provenance --access public");
    expect(upgrade).toBeGreaterThan(-1);
    expect(publish).toBeGreaterThan(upgrade);
  });

  it("asks for an OIDC token in the environment the trusted publisher names", () => {
    expect(CODE).toMatch(/^ {2}id-token: write$/m);
    expect(CODE).toMatch(/^ {4}environment: npm$/m);
  });

  it("runs only when dispatched by hand", () => {
    expect(CODE).toMatch(/^on:\n {2}workflow_dispatch:\n\n/m);
  });
});
