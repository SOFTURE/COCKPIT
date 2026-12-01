// Where a watched project's Grafana alert folder comes from: its rules file at one of the known paths (first found
// wins), or else the folder named after the repository in kebab case.
import { parseGrafanaRulesFile } from "@softure-ai/observability/node";
import type { AdapterContext } from "../contract.ts";
import type { HealthUnknownReason } from "./project-health.ts";

/** The paths projects keep their `softure-observability` rules file at, in the order they are tried. */
export const RULES_FILE_PATHS = ["ops/grafana/rules.json", "grafana/alert-rules.json", "grafana/pl/alert-rules.json"] as const;

export interface FoundRulesFile {
  readonly path: string;
  readonly folderUid: string;
  readonly folderTitle: string;
  readonly ruleUids: ReadonlySet<string>;
}

export type RulesFileSearch =
  | { readonly kind: "found"; readonly file: FoundRulesFile }
  | { readonly kind: "none" }
  | { readonly kind: "rate_limited"; readonly retryAfterSeconds: number | null }
  | { readonly kind: "failed"; readonly reason: Extract<HealthUnknownReason, "rules_unreadable" | "rules_invalid"> };

/** The first rules file found; a rate limit, an unreadable or an invalid file ends the search without a fallback. */
export async function findRulesFile({ client, project }: AdapterContext): Promise<RulesFileSearch> {
  for (const path of RULES_FILE_PATHS) {
    const file = await client.getJsonFile(project.owner, project.name, path, project.branch);
    if (!file.ok) {
      if (file.kind === "not_found") {
        continue;
      }
      if (file.kind === "rate_limited") {
        return { kind: "rate_limited", retryAfterSeconds: file.retryAfterSeconds };
      }
      return { kind: "failed", reason: file.kind === "invalid_answer" ? "rules_invalid" : "rules_unreadable" };
    }
    const parsed = parseGrafanaRulesFile(file.value);
    if (!parsed.isValid) {
      return { kind: "failed", reason: "rules_invalid" };
    }
    const { folder, rules } = parsed.value;
    return { kind: "found", file: { path, folderUid: folder.uid, folderTitle: folder.title, ruleUids: new Set(rules.map((rule) => rule.uid)) } };
  }
  return { kind: "none" };
}

/** The folder uid a repository's name gives in kebab case (`MY_APP` → `my-app`). */
export function getFolderUidByName(repositoryName: string): string {
  return repositoryName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
