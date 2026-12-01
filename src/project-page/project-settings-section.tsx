// A project's Settings tab: a card "Group" with the project's group select and a link to where the groups are defined
// (Settings → Project groups), which asks to add groups first when none exists (CT-31); and a card "Health" with where
// its health is read from in Grafana, set by hand or turned off (GH-2).
import Link from "next/link";
import { fillMessage, type AppMessages } from "../../messages/index.ts";
import type { HealthFolderSetting } from "../../modules/projects/health-folder.ts";
import type { GroupRef } from "../projects/group-projects.ts";
import { SectionCard } from "../shell/section-card.tsx";
import { buildProjectGroupOptions } from "./project-group-options.ts";
import { ProjectGroupSelect, type ProjectGroupSaveResult } from "./project-group-select.tsx";
import { ProjectHealthSettings } from "./project-health-settings.tsx";

export interface ProjectHealthSettingsInput {
  readonly setting: HealthFolderSetting;
  /** Where the health comes from now, in words (describeHealthSettingSource). */
  readonly source: string;
  readonly action: (formData: FormData) => Promise<ProjectGroupSaveResult>;
}

export interface ProjectSettingsSectionProps {
  readonly repositoryKey: string;
  readonly groupId: number | null;
  readonly groups: readonly GroupRef[];
  readonly collator: Intl.Collator;
  readonly copy: AppMessages["projectSettings"];
  readonly action: (formData: FormData) => Promise<ProjectGroupSaveResult>;
  readonly health: ProjectHealthSettingsInput;
}

export function ProjectSettingsSection({ repositoryKey, groupId, groups, collator, copy, action, health }: ProjectSettingsSectionProps) {
  const healthCopy = copy.health;
  return (
    <div className="grid gap-4">
      <SectionCard id="project-group-heading" title={copy.heading}>
        <ul className="grid">
          <ProjectGroupSelect
            repositoryKey={repositoryKey}
            options={buildProjectGroupOptions(groups, groupId, collator)}
            copy={{
              title: copy.groupTitle,
              hint: copy.groupHint,
              helpLabel: fillMessage(copy.fieldHelpLabel, { field: copy.groupTitle }),
              noGroup: copy.noGroup,
              saved: copy.saved,
            }}
            action={action}
          />
        </ul>
        <Link
          href="/settings#project-groups-heading"
          className="mt-2 inline-flex min-h-touch-target items-center text-small underline underline-offset-2 md:min-h-7"
          data-manage-groups
        >
          {groups.length === 0 ? copy.addGroups : copy.manageGroups}
        </Link>
      </SectionCard>
      <SectionCard id="project-health-heading" title={healthCopy.heading} description={healthCopy.description}>
        <ProjectHealthSettings
          repositoryKey={repositoryKey}
          setting={health.setting}
          source={health.source}
          copy={{
            detailsLabel: healthCopy.detailsLabel,
            source: healthCopy.source,
            enabledTitle: healthCopy.enabledTitle,
            enabledHint: healthCopy.enabledHint,
            enabledHelpLabel: fillMessage(copy.fieldHelpLabel, { field: healthCopy.enabledTitle }),
            enabledOn: healthCopy.enabledOn,
            enabledOff: healthCopy.enabledOff,
            folderTitle: healthCopy.folderTitle,
            folderHint: healthCopy.folderHint,
            folderHelpLabel: fillMessage(copy.fieldHelpLabel, { field: healthCopy.folderTitle }),
            folderPlaceholder: healthCopy.folderPlaceholder,
            save: healthCopy.save,
            saved: copy.saved,
          }}
          action={health.action}
        />
      </SectionCard>
    </div>
  );
}
