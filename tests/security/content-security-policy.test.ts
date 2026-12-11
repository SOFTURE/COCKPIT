import { readCspNonce } from "@softure-ai/security/testing";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "../../proxy.ts";
import { createSiteCspProxy } from "../../src/security/content-security-policy.ts";

const ORIGIN = "http://localhost:3000";
const CSP = "content-security-policy";
const CLOUDFLARE_BEACON_HOST = "https://static.cloudflareinsights.com";
const CLOUDFLARE_INSIGHTS_ORIGIN = "https://cloudflareinsights.com";

function getDirectives(policy: string): Map<string, string[]> {
  return new Map(
    policy
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter((parts) => parts[0] !== "")
      .map(([name = "", ...sources]) => [name, sources]),
  );
}

function request(path: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`${ORIGIN}${path}`, { headers });
}

describe("createSiteCspProxy", () => {
  it("enforces the policy instead of only reporting it", () => {
    expect(createSiteCspProxy({ development: false }).headerName).toBe("Content-Security-Policy");
  });
});

describe("proxy", () => {
  it("answers a page with a script-src that takes a nonce and no inline scripts", () => {
    const response = proxy(request("/login"));
    const policy = response.headers.get(CSP) ?? "";
    const scriptSrc = getDirectives(policy).get("script-src") ?? [];

    expect(scriptSrc).toEqual(["'self'", `'nonce-${readCspNonce(policy) ?? ""}'`, CLOUDFLARE_BEACON_HOST]);
    expect(scriptSrc).not.toContain("'unsafe-inline'");
    expect(scriptSrc).not.toContain("'unsafe-eval'");
  });

  it("admits the beacon the edge injects without the nonce (#335): no 'strict-dynamic', which would ignore hosts", () => {
    const directives = getDirectives(proxy(request("/login")).headers.get(CSP) ?? "");

    expect(directives.get("script-src")).toContain(CLOUDFLARE_BEACON_HOST);
    expect(directives.get("script-src")).not.toContain("'strict-dynamic'");
    expect(directives.get("connect-src")).toEqual(expect.arrayContaining(["'self'", CLOUDFLARE_INSIGHTS_ORIGIN]));
  });

  it("admits no other host in script-src or connect-src", () => {
    const directives = getDirectives(proxy(request("/login")).headers.get(CSP) ?? "");
    const hosts = [...(directives.get("script-src") ?? []), ...(directives.get("connect-src") ?? [])].filter((source) =>
      source.startsWith("http"),
    );

    expect(hosts.sort()).toEqual([CLOUDFLARE_INSIGHTS_ORIGIN, CLOUDFLARE_BEACON_HOST].sort());
  });

  it("keeps the static directives and sets no form-action, which would block the OAuth consent redirect", () => {
    const directives = getDirectives(proxy(request("/login")).headers.get(CSP) ?? "");

    expect(directives.get("default-src")).toEqual(["'self'"]);
    expect(directives.get("object-src")).toEqual(["'none'"]);
    expect(directives.get("base-uri")).toEqual(["'self'"]);
    expect(directives.get("frame-ancestors")).toEqual(["'none'"]);
    expect(directives.has("form-action")).toBe(false);
  });

  it("forwards the policy and the nonce on the request, so Next stamps its scripts and the layout reads the nonce", () => {
    const response = proxy(request("/login"));
    const nonce = readCspNonce(response.headers.get(CSP) ?? "");

    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(response.headers.get("x-middleware-request-x-nonce")).toBe(nonce);
    expect(response.headers.get(`x-middleware-request-${CSP}`)).toBe(response.headers.get(CSP));
    expect(response.headers.get("x-middleware-override-headers")?.split(",")).toEqual(expect.arrayContaining([CSP, "x-nonce"]));
  });

  it("draws a new nonce for every request", () => {
    const first = readCspNonce(proxy(request("/login")).headers.get(CSP) ?? "");
    const second = readCspNonce(proxy(request("/login")).headers.get(CSP) ?? "");

    expect(first).not.toBe(second);
  });

  it("leaves the guard's redirect to the login page as it is", () => {
    const response = proxy(request("/projects"));

    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(response.status).toBeLessThan(400);
    expect(response.headers.has(CSP)).toBe(false);
  });

  it("leaves API routes to the static policy of next.config", () => {
    expect(proxy(request("/api/health")).headers.has(CSP)).toBe(false);
  });
});
