// The page policy (#312): a Content-Security-Policy whose `script-src` takes a fresh nonce per request instead of
// `'unsafe-inline'`, from @softure-ai/security. Next.js stamps its own inline scripts with the nonce it reads from the
// forwarded request header; the root layout gives it to the theme script. Enforced from the start: the e2e fails on
// any violation of any page (e2e/test.ts), so a script the policy would block never reaches master.
//
// The production edge (Cloudflare Web Analytics, automatic installation) adds its beacon script to every HTML page
// without the nonce (#335). Under `'strict-dynamic'` a browser ignores host sources, so the policy leaves it out: the
// nonce still covers Next's inline scripts, `'self'` its chunks, and the beacon's host is the one host admitted.
import { createCspProxy, type CspProxy } from "@softure-ai/security/csp";

/** Where the edge-injected beacon script is served from. */
export const CLOUDFLARE_BEACON_HOST = "https://static.cloudflareinsights.com";
/** Where the beacon sends its measurements. */
export const CLOUDFLARE_INSIGHTS_ORIGIN = "https://cloudflareinsights.com";

export interface SiteCspOptions {
  /** `next dev`: React refresh and the error overlay need `'unsafe-eval'`. */
  readonly development: boolean;
}

/** The proxy piece that answers every page with the enforced policy; `/api/`, static files and redirects keep the static one. */
export function createSiteCspProxy(options: SiteCspOptions): CspProxy {
  return createCspProxy({
    mode: "enforce",
    development: options.development,
    strictDynamic: false,
    directives: {
      "script-src": [CLOUDFLARE_BEACON_HOST],
      "connect-src": [CLOUDFLARE_INSIGHTS_ORIGIN],
    },
  });
}
