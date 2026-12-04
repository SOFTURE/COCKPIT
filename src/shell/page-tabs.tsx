// The one tab pattern of every screen with several sections (CT-21): the theme's TabBar with each tab a link (the shown
// tab in the address), touch-sized on a phone and the control height from md up, an optional icon before the label, an
// optional count and status mark after it; a strip can sit nested under another (`level="sub"`) and can have no shown
// tab (`current={null}`); and the panel under it, marked with the shown tab.
import { TabBar, type TabBarStatus } from "@softure-ai/theme-notion";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Touch-sized tabs on a phone, the theme's control height from md up (as the other actions). */
const TAB_SIZE = "md:h-control-height md:min-w-0";

export interface PageTab<Key extends string> {
  readonly key: Key;
  readonly label: string;
  readonly href: string;
  /** Undefined when the tab shows no icon. */
  readonly icon?: LucideIcon | undefined;
  /** Undefined when the tab shows no counter. */
  readonly count?: number | undefined;
  /** The theme's status mark after the label; its label is read as part of the tab's name. */
  readonly status?: TabBarStatus | undefined;
}

export interface PageTabsProps<Key extends string> {
  readonly label: string;
  readonly tabs: readonly PageTab<Key>[];
  /** Null when no tab is shown. */
  readonly current: Key | null;
  /** `sub` for a strip nested under another. */
  readonly level?: "top" | "sub";
}

export function PageTabs<Key extends string>({ label, tabs, current, level = "top" }: PageTabsProps<Key>) {
  return (
    <TabBar
      label={label}
      size="touch"
      level={level}
      tabClassName={TAB_SIZE}
      current={current}
      tabs={tabs.map(({ key, label: tabLabel, href, icon: Icon, count, status }) => ({
        key,
        label: tabLabel,
        href,
        ...(Icon === undefined ? {} : { icon: <Icon aria-hidden="true" /> }),
        ...(count === undefined ? {} : { count }),
        ...(status === undefined ? {} : { status }),
      }))}
    />
  );
}

export function TabPanel({ current, children }: { readonly current: string; readonly children: ReactNode }) {
  return (
    <div className="grid gap-4" data-tab-panel={current}>
      {children}
    </div>
  );
}
