// A project's health from its Grafana alert folder: the folder its rules file names (at one of the known paths), or
// else the folder named after the repository. Every rule in the folder counts; the project is unhealthy while any of
// them fires. Without a configured backend, or with neither a file nor a folder by name, the project has no health
// source and shows nothing extra.
import type { AdapterContext, AdapterRead } from "../contract.ts";
import { findRulesFile, getFolderUidByName } from "./find-grafana-folder.ts";
import { getGrafanaRuleStates, type GrafanaRuleState, type GrafanaSource } from "./grafana-rules.ts";
import type { HealthSource, HealthUnknownReason, ProjectHealth } from "./project-health.ts";

const FIRING_STATES = new Set(["firing", "alerting"]);

const BACKEND_REASONS = { refused: "backend_refused", unavailable: "backend_unavailable", invalid_answer: "backend_invalid_answer" } as const;

export interface ReadHealthOptions extends AdapterContext {
  /** Null while the operator has not configured a backend: nothing is read. */
  readonly grafana: GrafanaSource | null;
}

interface FolderToRead {
  readonly source: HealthSource;
  readonly folderUid: string;
  /** The title a rules file gives its folder; Grafana's own title wins when it answers one. */
  readonly fileTitle: string | null;
  /** Rule uids a rules file lists: they match a rule Grafana answers without its folder. */
  readonly ruleUids: ReadonlySet<string>;
}

function unknown(reason: HealthUnknownReason): AdapterRead<ProjectHealth> {
  return { status: "unknown", reason };
}

function isInFolder(rule: GrafanaRuleState, folder: FolderToRead): boolean {
  return rule.folderUid === null ? rule.uid !== null && folder.ruleUids.has(rule.uid) : rule.folderUid === folder.folderUid;
}

/** The folder's alert list in Grafana, filtered by the folder (the alert list's `namespace:` search). */
export function getAlertsUrl(grafanaUrl: string, folderTitle: string): string {
  const root = grafanaUrl.replace(/\/+$/, "");
  const namespace = /\s/.test(folderTitle) ? `"${folderTitle.replaceAll('"', "")}"` : folderTitle;
  return `${root}/alerting/list?search=${encodeURIComponent(`namespace:${namespace}`)}`;
}

export async function readHealth({ client, project, grafana }: ReadHealthOptions): Promise<AdapterRead<ProjectHealth>> {
  if (grafana === null) {
    return { status: "absent" };
  }
  const search = await findRulesFile({ client, project });
  if (search.kind === "rate_limited") {
    return { status: "rate_limited", retryAfterSeconds: search.retryAfterSeconds };
  }
  if (search.kind === "failed") {
    return unknown(search.reason);
  }
  const folder: FolderToRead =
    search.kind === "found"
      ? { source: { kind: "file", path: search.file.path }, folderUid: search.file.folderUid, fileTitle: search.file.folderTitle, ruleUids: search.file.ruleUids }
      : { source: { kind: "name" }, folderUid: getFolderUidByName(project.name), fileTitle: null, ruleUids: new Set() };
  const isByName = folder.source.kind === "name";

  const states = await getGrafanaRuleStates(grafana, folder.folderUid);
  if (!states.ok) {
    // Without an answer COCKPIT cannot tell that a project without a rules file has a folder at all.
    return isByName ? { status: "absent" } : unknown(BACKEND_REASONS[states.kind]);
  }
  // Grafana before 11.4 ignores the folder filter, so the folder is checked here again.
  const own = states.rules.filter((rule) => isInFolder(rule, folder));
  if (own.length === 0) {
    return isByName ? { status: "absent" } : unknown("rules_not_applied");
  }
  const folderTitle = own.find((rule) => rule.folderTitle !== null)?.folderTitle ?? folder.fileTitle ?? folder.folderUid;
  const origin = { source: folder.source, folderTitle, folderUid: folder.folderUid, alertsUrl: getAlertsUrl(grafana.url, folderTitle) };
  const firing = own.filter((rule) => FIRING_STATES.has(rule.state.toLowerCase())).map((rule) => rule.title);
  return {
    status: "value",
    value: firing.length > 0 ? { kind: "unhealthy", firing, origin } : { kind: "healthy", rules: own.length, origin },
  };
}
