// The page policy (#312): a Content-Security-Policy whose `script-src` takes a fresh nonce per request instead of
// `'unsafe-inline'`, from @softure-ai/security. Next.js stamps its own inline scripts with the nonce it reads from the
// forwarded request header; the root layout gives it to the theme script. Enforced from the start: the e2e fails on
// any violation of any page (e2e/test.ts), so a script the policy would block never reaches master.
import { createCspProxy, type CspProxy } from "@softure-ai/security/csp";

export interface SiteCspOptions {
  /** `next dev`: React refresh and the error overlay need `'unsafe-eval'`. */
  readonly development: boolean;
}

/** The proxy piece that answers every page with the enforced policy; `/api/`, static files and redirects keep the static one. */
export function createSiteCspProxy(options: SiteCspOptions): CspProxy {
  return createCspProxy({ mode: "enforce", development: options.development });
}
