// What waits for a project's next deploy (CT-2): the pull requests merged into the main branch since the last release
// and the secrets its compose file requires now that it did not at the tag in production (the compose file at both
// refs, or once when the comparison shows it did not change). Read-only; a rate limit stops the scan, any other failure
// leaves only that fact unknown.
import type { ForgeClient, ForgeRead } from "../../forge/client.ts";
import { getTextFile } from "../../forge/text-file.ts";
import type { AdapterProject } from "../contract.ts";
import type { DeployState } from "./deploy-state.ts";
import type { MergedChanges } from "./merged-changes.ts";
import { isFileUnchanged, type Compare } from "./read-compare.ts";
import { COMPOSE_FILE, getAddedNames } from "./required-secrets.ts";

export type Waiting = NonNullable<DeployState["waiting"]>;

export type WaitingRead = { readonly ok: true; readonly value: Waiting } | { readonly ok: false; readonly retryAfterSeconds: number | null };

export interface WaitingQuery {
  readonly client: ForgeClient;
  readonly project: AdapterProject;
  /** The last published release's tag, or null. */
  readonly releaseTag: string | null;
  /** The release's tag compared with the main branch. */
  readonly compare: ForgeRead<Compare>;
  /** What was merged since that release; null when unknown or without a release. */
  readonly merged: (MergedChanges & { readonly isLowerBound: boolean }) | null;
  /** The tag running in production, or null. */
  readonly productionTag: string | null;
}

const NOT_READ: ForgeRead<never> = { ok: false, kind: "not_found" };

function readCompose(client: ForgeClient, project: AdapterProject, ref: string): Promise<ForgeRead<string>> {
  return getTextFile(client, { owner: project.owner, name: project.name, path: COMPOSE_FILE, ref });
}

function toSecrets(since: string | null, deployed: ForgeRead<string>, current: ForgeRead<string>): Waiting["secrets"] {
  if (since === null || !deployed.ok || !current.ok) {
    return null;
  }
  return { since, added: getAddedNames(deployed.value, current.value) };
}

export async function readWaiting({ client, project, releaseTag, compare, merged, productionTag }: WaitingQuery): Promise<WaitingRead> {
  const isUnchanged = productionTag !== null && productionTag === releaseTag && isFileUnchanged(compare, COMPOSE_FILE);
  const currentRead = productionTag === null ? NOT_READ : readCompose(client, project, project.branch);
  const deployedRead = productionTag === null || isUnchanged ? currentRead : readCompose(client, project, productionTag);
  const [current, deployed] = await Promise.all([currentRead, deployedRead]);
  for (const answer of [current, deployed]) {
    if (!answer.ok && answer.kind === "rate_limited") {
      return { ok: false, retryAfterSeconds: answer.retryAfterSeconds };
    }
  }
  return {
    ok: true,
    value: {
      release: releaseTag,
      // A package update waits for the deploy like any other merge.
      merged: merged === null ? null : { count: merged.pullRequests + merged.packageUpdates, isLowerBound: merged.isLowerBound },
      secrets: toSecrets(productionTag, deployed, current),
    },
  };
}
