import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config.ts";

describe("next.config headers", () => {
  it("send the site-wide security headers on every path, not only the OAuth consent page", async () => {
    const rules = await nextConfig.headers?.();

    expect(rules).toEqual([
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ]);
  });
});
