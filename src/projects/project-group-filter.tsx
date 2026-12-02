"use client";

// One project group at a time for a screen that lists many projects' things (PL-1 first): the theme's filter pill
// (`Group: All projects ▾`) with one choice per group, in the owner's group order, and No group last. The choice lives
// in the address (`?group=<id>` or `?group=none`), so a reload or a shared link keeps it.
import { DropdownMenuRadioGroup, DropdownMenuRadioItem, FilterChip, ICON_STROKE_WIDTH } from "@softure-ai/theme-notion";
import { Folders } from "lucide-react";
import { useRouter } from "next/navigation";

export const ALL_GROUPS = "all";
export const NO_GROUP = "none";

export interface ProjectGroupFilterOption {
  /** `all`, `none` or a group's id. */
  readonly value: string;
  readonly label: string;
  /** The address that shows this choice. */
  readonly href: string;
}

export interface ProjectGroupFilterProps {
  readonly label: string;
  readonly options: readonly ProjectGroupFilterOption[];
  readonly current: string;
}

export function ProjectGroupFilter({ label, options, current }: ProjectGroupFilterProps) {
  const router = useRouter();
  const shown = options.find((option) => option.value === current) ?? options[0];
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" data-group-filter={current}>
      <FilterChip
        label={label}
        value={shown?.label ?? ""}
        isActive={current !== ALL_GROUPS}
        icon={<Folders aria-hidden="true" strokeWidth={ICON_STROKE_WIDTH} />}
        // Touch-sized on a phone: the theme's pill is 24 px at every width (SOFTURE/AI#1610).
        className="max-md:h-touch-target max-md:px-3"
      >
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={(value) => {
            const option = options.find((candidate) => candidate.value === value);
            if (option !== undefined) {
              router.push(option.href);
            }
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </FilterChip>
    </div>
  );
}
