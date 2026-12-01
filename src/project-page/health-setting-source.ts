// The Source row of a project's Health settings (GH-2): where its health comes from now, in words. The setting wins
// over the last stored read: health turned off says so at once, and a folder the last scan did not read yet says it
// will be read at the next scan.
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { HealthFolderSetting } from "../../modules/projects/health-folder.ts";
import { describeOrigin } from "../adapters/observability/health-chip.tsx";
import type { HealthView } from "../adapters/observability/health-view.ts";

export interface HealthSettingSourceCopy {
  readonly settings: AppMessages["projectSettings"]["health"];
  readonly health: AppMessages["health"];
}

/** Reasons a read of a folder set by hand can give: the other ones come from the rules file of an automatic search. */
const SET_FOLDER_REASONS: ReadonlySet<string> = new Set(["folder_empty", "backend_refused", "backend_unavailable", "backend_invalid_answer"]);

export function describeHealthSettingSource(copy: HealthSettingSourceCopy, setting: HealthFolderSetting, health: HealthView): string {
  if (setting.isOff) {
    return copy.settings.sourceOff;
  }
  const origin = health.kind === "healthy" || health.kind === "unhealthy" ? health.origin : undefined;
  const readSetUid = origin?.source.kind === "set" ? origin.source.folderUid : null;
  const isSetFolderFailure = health.kind === "unknown" && SET_FOLDER_REASONS.has(health.reason);
  if (setting.folderUid !== null && setting.folderUid !== readSetUid && !isSetFolderFailure) {
    return fillMessage(copy.settings.sourcePending, { folder: setting.folderUid });
  }
  if (setting.folderUid === null && readSetUid !== null) {
    return copy.settings.sourceNextScan;
  }
  switch (health.kind) {
    case "none":
      return copy.settings.sourceNone;
    case "unknown":
      return copy.health.unknownReasons[health.reason];
    default:
      return origin === undefined ? copy.settings.sourceNextScan : describeOrigin(copy.health, origin);
  }
}
