// The security headers every path sends (#312): the OAuth consent page's (no framing, from @softure-ai/mcp-access)
// plus the script-independent part of a Content-Security-Policy. Pages also get the nonce-based policy from proxy.ts
// (content-security-policy.ts); this one still covers what the proxy skips (`/api/`, static files, redirects).
// `form-action` stays unset, because Chrome applies it to the consent form's redirect to the client's callback on
// another origin.
import { OAUTH_CONSENT_PAGE_HEADERS } from "@softure-ai/mcp-access";

const CSP_HEADER = "Content-Security-Policy";

/** No plugins (`object`, `embed`), and no `<base>` element that sends relative script URLs to another origin. */
const STATIC_DIRECTIVES = ["object-src 'none'", "base-uri 'self'"] as const;

export interface SiteHeader {
  readonly key: string;
  readonly value: string;
}

/** Fresh header objects for `next.config`'s `headers()`; the consent page's policy is extended, never replaced. */
export function getSiteHeaders(): SiteHeader[] {
  return OAUTH_CONSENT_PAGE_HEADERS.map((header) =>
    header.key === CSP_HEADER ? { key: header.key, value: [header.value, ...STATIC_DIRECTIVES].join("; ") } : { ...header },
  );
}
