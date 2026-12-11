import { OAUTH_CONSENT_PAGE_HEADERS } from "@softure-ai/mcp-access";
import { describe, expect, it } from "vitest";
import { getSiteHeaders } from "../../src/security/site-headers.ts";

function getPolicy(headers: readonly { key: string; value: string }[]): string[] {
  const policy = headers.find((header) => header.key === "Content-Security-Policy")?.value ?? "";
  return policy.split(";").map((directive) => directive.trim()).filter((directive) => directive !== "");
}

describe("getSiteHeaders", () => {
  it("keeps every directive of the OAuth consent page's policy, so the site-wide rule never loosens that page", () => {
    const site = getPolicy(getSiteHeaders());
    for (const directive of getPolicy(OAUTH_CONSENT_PAGE_HEADERS)) {
      expect(site).toContain(directive);
    }
  });

  it("forbids plugins and a <base> element that points scripts elsewhere", () => {
    expect(getPolicy(getSiteHeaders())).toEqual(expect.arrayContaining(["object-src 'none'", "base-uri 'self'"]));
  });

  it("sets no form-action, which would block the OAuth consent form's redirect to the client", () => {
    expect(getPolicy(getSiteHeaders()).some((directive) => directive.startsWith("form-action"))).toBe(false);
  });

  it("keeps the consent page's other headers", () => {
    expect(getSiteHeaders()).toContainEqual({ key: "X-Frame-Options", value: "DENY" });
  });

  it("returns fresh objects, so a caller cannot change the package's constant", () => {
    const first = getSiteHeaders();
    expect(first).not.toBe(getSiteHeaders());
    expect(first[0]).not.toBe(OAUTH_CONSENT_PAGE_HEADERS[0]);
  });
});
