// The open repair issue of a broken project (RP-2), read from the forge when its Error tab is shown (the scan stores
// no cockpit issues). The button still works without it: a press finds the open issue before creating one.
import "server-only";
import { parseRepositoryName } from "../forge/repository-name.ts";
import { getForgeClient } from "../projects/forge-access.ts";
import { findOpenRepair, type OpenRepair } from "./repair-issue.ts";

export async function loadOpenRepair(fullName: string): Promise<OpenRepair | null> {
  const client = getForgeClient();
  const parsed = parseRepositoryName(fullName);
  if (client === null || !parsed.ok) {
    return null;
  }
  const issues = await client.listCockpitIssues(parsed.value.owner, parsed.value.name);
  return issues.ok ? findOpenRepair(issues.value) : null;
}
