// What a project's stored deploy read shows: nothing (no deploy source), its deploy state, or unknown with the
// reason its source failed; and how fresh its last release is, which a project without a deploy source has too.
import type { StoredAdapterRead } from "../../../modules/adapters/reads.ts";
import { DEPLOY_ADAPTER_ID, DEPLOY_UNKNOWN_REASONS, deployStateSchema, type DeployUnknownReason, type ShownDeployState } from "./deploy-state.ts";
import type { ReleaseFreshness } from "./freshness-state.ts";

export type DeployView =
  | { readonly kind: "none" }
  | { readonly kind: "state"; readonly state: ShownDeployState }
  | { readonly kind: "unknown"; readonly reason: DeployUnknownReason | "other" };

export const NO_DEPLOY: DeployView = { kind: "none" };

function toReason(reason: string): DeployUnknownReason | "other" {
  return (DEPLOY_UNKNOWN_REASONS as readonly string[]).includes(reason) ? (reason as DeployUnknownReason) : "other";
}

function findDeployRead(reads: readonly StoredAdapterRead[], key: string): StoredAdapterRead | undefined {
  return reads.find((candidate) => candidate.key === key && candidate.adapter === DEPLOY_ADAPTER_ID);
}

/** The deploy view of one project, from every stored adapter read (the deploy one, if any). */
export function getDeployView(reads: readonly StoredAdapterRead[], key: string): DeployView {
  const read = findDeployRead(reads, key);
  if (read === undefined || read.status === "absent") {
    return NO_DEPLOY;
  }
  if (read.status === "unknown") {
    return { kind: "unknown", reason: toReason(read.reason) };
  }
  // The stored value was valid when written; it is read defensively all the same.
  const state = deployStateSchema.safeParse(read.value);
  if (!state.success) {
    return { kind: "unknown", reason: "other" };
  }
  const { last } = state.data;
  return last === null ? NO_DEPLOY : { kind: "state", state: { ...state.data, last } };
}

/** How fresh a project's last release is, from its stored deploy read; null when no scan has read it yet or it failed. */
export function getReleaseFreshness(reads: readonly StoredAdapterRead[], key: string): ReleaseFreshness | null {
  const read = findDeployRead(reads, key);
  if (read?.status !== "value") {
    return null;
  }
  const state = deployStateSchema.safeParse(read.value);
  return state.success ? (state.data.freshness ?? null) : null;
}
