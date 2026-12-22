// A project's release facts (RF-1) for the tests of the screens and answers that show them. Fictional.
import type { StoredAdapterRead } from "../../modules/adapters/reads.ts";
import type { ReleaseFreshness, Unreleased } from "../../src/adapters/deploy/freshness-state.ts";

export const PUBLISHED_AT = "2026-11-01T12:00:00Z";
export const UI_BUMP = { name: "@softure-ai/ui", released: "0.4.0", current: "0.5.0" } as const;

export interface FreshnessOptions extends Partial<Unreleased> {
  readonly autoDeploy?: boolean;
  readonly publishedAt?: string | null;
  readonly lastDeploy?: ReleaseFreshness["lastDeploy"];
}

/** A published release with three pull requests, two roadmap items and no package waiting, unless said otherwise. */
export function buildFreshness({
  autoDeploy = false,
  publishedAt = PUBLISHED_AT,
  lastDeploy = { result: "passed", at: "2026-11-01T12:10:00Z" },
  pullRequests = { count: 3, isLowerBound: false, hasSecurityFix: false },
  items = { count: 2, isLowerBound: false },
  packages = [],
}: FreshnessOptions = {}): ReleaseFreshness {
  return { autoDeploy, lastDeploy, release: { kind: "published", tag: "v1.4.0", publishedAt, unreleased: { pullRequests, items, packages } } };
}

/** `count` listed pull requests. */
export function pulls(count: number, isLowerBound = false): Unreleased["pullRequests"] {
  return { count, isLowerBound, hasSecurityFix: false };
}

/** The deploy adapter's stored read of one project, with these release facts and no deploy source. */
export function freshnessRead(key: string, freshness: ReleaseFreshness): StoredAdapterRead {
  return { key, adapter: "deploy", readAt: new Date(PUBLISHED_AT), status: "value", value: { production: null, last: null, waiting: null, freshness } };
}
