"use client";

// The Health card of a project's Settings tab (GH-2): a Source row saying where its health comes from now, a "Read
// health" switch that saves at once, and a "Grafana folder" field saved with its button (empty goes back to the
// automatic search). Each row shows a muted "Saved" after its title; a refused save shows a FieldError under its
// control and the control goes back to what is stored.
import { Button, DetailTable, FieldError, Input, Switch } from "@softure-ai/theme-notion";
import { useId, useState, useTransition, type FormEvent } from "react";
import type { HealthFolderSetting } from "../../modules/projects/health-folder.ts";
import { SettingsRow } from "../settings/settings-row.tsx";
import type { ProjectGroupSaveResult } from "./project-group-select.tsx";

export interface ProjectHealthSettingsCopy {
  readonly detailsLabel: string;
  readonly source: string;
  readonly enabledTitle: string;
  readonly enabledHint: string;
  readonly enabledHelpLabel: string;
  readonly enabledOn: string;
  readonly enabledOff: string;
  readonly folderTitle: string;
  readonly folderHint: string;
  readonly folderHelpLabel: string;
  readonly folderPlaceholder: string;
  readonly save: string;
  readonly saved: string;
}

export interface ProjectHealthSettingsProps {
  readonly repositoryKey: string;
  readonly setting: HealthFolderSetting;
  /** Where the health comes from now, in words (describeHealthSettingSource). */
  readonly source: string;
  readonly copy: ProjectHealthSettingsCopy;
  readonly action: (formData: FormData) => Promise<ProjectGroupSaveResult>;
}

type SaveState = { readonly status: "idle" } | { readonly status: "saved" } | { readonly status: "failed"; readonly message: string };
type Row = "enabled" | "folder";

const IDLE: SaveState = { status: "idle" };

function toForm(repositoryKey: string, setting: HealthFolderSetting): FormData {
  const formData = new FormData();
  formData.set("repositoryKey", repositoryKey);
  formData.set("folderUid", setting.folderUid ?? "");
  formData.set("healthOff", setting.isOff ? "true" : "false");
  return formData;
}

export function ProjectHealthSettings({ repositoryKey, setting, source, copy, action }: ProjectHealthSettingsProps) {
  const [stored, setStored] = useState(setting);
  const [isOff, setIsOff] = useState(setting.isOff);
  const [folder, setFolder] = useState(setting.folderUid ?? "");
  const [received, setReceived] = useState(setting);
  if (received.folderUid !== setting.folderUid || received.isOff !== setting.isOff) {
    // The page was read again and the setting changed, here or by another admin: a save must not send the old one back.
    setReceived(setting);
    setStored(setting);
    if (received.isOff !== setting.isOff) {
      setIsOff(setting.isOff);
    }
    // Only a new stored folder replaces the field: saving the switch must not drop a folder typed but not saved yet.
    if (received.folderUid !== setting.folderUid) {
      setFolder(setting.folderUid ?? "");
    }
  }
  const [saves, setSaves] = useState<Record<Row, SaveState>>({ enabled: IDLE, folder: IDLE });
  const [isSaving, startSaving] = useTransition();
  const switchId = useId();
  const folderId = useId();
  const folderErrorId = useId();

  function save(row: Row, next: HealthFolderSetting) {
    setSaves({ enabled: IDLE, folder: IDLE });
    startSaving(async () => {
      const result = await action(toForm(repositoryKey, next));
      if (result.ok) {
        setStored(next);
        setSaves((current) => ({ ...current, [row]: { status: "saved" } }));
        return;
      }
      if (row === "enabled") {
        setIsOff(stored.isOff);
      }
      setSaves((current) => ({ ...current, [row]: { status: "failed", message: result.message } }));
    });
  }

  function toggle(checked: boolean) {
    setIsOff(!checked);
    save("enabled", { folderUid: stored.folderUid, isOff: !checked });
  }

  function submitFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = folder.trim();
    save("folder", { folderUid: trimmed === "" ? null : trimmed, isOff: stored.isOff });
  }

  const enabledSave = saves.enabled;
  const folderSave = saves.folder;
  const isFolderInvalid = folderSave.status === "failed";
  return (
    <div className="grid gap-4">
      <DetailTable label={copy.detailsLabel} rows={[{ key: "health-setting-source", label: copy.source, value: <span data-health-setting-source="">{source}</span> }]} />
      <ul className="grid">
        <SettingsRow
          title={copy.enabledTitle}
          hint={copy.enabledHint}
          helpLabel={copy.enabledHelpLabel}
          status={enabledSave.status === "saved" ? copy.saved : ""}
          action={
            <span className="flex flex-col items-end gap-1">
              <span className="flex min-h-touch-target items-center gap-2 md:min-h-7">
                <Switch
                  id={switchId}
                  size="touch"
                  checked={!isOff}
                  disabled={isSaving}
                  onCheckedChange={toggle}
                  aria-label={copy.enabledTitle}
                  data-health-enabled-switch=""
                />
                <label htmlFor={switchId} className="text-ui" aria-hidden="true">
                  {isOff ? copy.enabledOff : copy.enabledOn}
                </label>
              </span>
              {enabledSave.status === "failed" ? <FieldError>{enabledSave.message}</FieldError> : null}
            </span>
          }
        />
        <SettingsRow
          title={copy.folderTitle}
          hint={copy.folderHint}
          helpLabel={copy.folderHelpLabel}
          status={folderSave.status === "saved" ? copy.saved : ""}
          stackOnPhone
          action={
            <form className="flex w-full flex-col gap-1 md:w-auto md:items-end" onSubmit={submitFolder} data-health-folder-form="">
              <span className="flex w-full gap-2">
                <Input
                  id={folderId}
                  name="folderUid"
                  value={folder}
                  onChange={(event) => setFolder(event.target.value)}
                  placeholder={copy.folderPlaceholder}
                  maxLength={80}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={copy.folderTitle}
                  aria-invalid={isFolderInvalid || undefined}
                  aria-describedby={isFolderInvalid ? folderErrorId : undefined}
                  className="min-h-touch-target min-w-0 flex-1 md:min-h-0 md:h-7 md:w-56 md:flex-none"
                />
                <Button type="submit" variant="outline" size="touch" disabled={isSaving} className="md:h-7 md:px-2.5">
                  {copy.save}
                </Button>
              </span>
              {isFolderInvalid ? (
                <FieldError id={folderErrorId} className="md:max-w-80">
                  {folderSave.message}
                </FieldError>
              ) : null}
            </form>
          }
        />
      </ul>
    </div>
  );
}
