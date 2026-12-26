"use client";

import {
  ICON_STROKE_WIDTH,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@softure-ai/theme-notion";
import { CalendarClock, FolderKanban, Inbox, Megaphone, Package, Rocket, Settings, SquareKanban, Zap, type LucideIcon } from "lucide-react";
import { AppLink, type AppLinkProps } from "./app-link.tsx";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { AppMessages } from "../../messages/index.ts";
import type { GroupedProject, ProjectGroupSection } from "../projects/group-projects.ts";
import { isActivePath, NAVIGATION, type NavigationKey } from "./navigation.ts";

const ICONS: Readonly<Record<NavigationKey, LucideIcon>> = {
  inbox: Inbox,
  plan: SquareKanban,
  broadcast: Megaphone,
  actions: Zap,
  scheduled: CalendarClock,
  projects: FolderKanban,
  packages: Package,
  deploys: Rocket,
  settings: Settings,
};

export interface SidebarProject extends GroupedProject {
  readonly slug: string;
  readonly name: string;
  readonly statusIcon?: ReactNode;
}

export interface AppSidebarProps {
  readonly copy: AppMessages["shell"];
  readonly inboxCount: number;
  /** The watched projects in the owner's groups, as `groupProjects` laid them out (CT-33); the sidebar keeps the order. */
  readonly projectSections: readonly ProjectGroupSection<SidebarProject>[];
  readonly footer: ReactNode;
}

/** What has no icon of its own steps aside while the desktop menu is folded to a rail of icons. */
const HIDDEN_WHEN_FOLDED = "group-data-[collapsible=icon]:hidden";

/**
 * The sidebar: the Main list, the watched projects in their groups and the footer. On a desktop it folds to a rail of
 * icons (the fold button at the header's end, or Ctrl/⌘+B), each Main entry naming itself in a tooltip; the project
 * groups and the footer step aside meanwhile. A phone opens it as a sheet from the header bar.
 */
export function AppSidebar({ copy, inboxCount, projectSections, footer }: AppSidebarProps) {
  const pathname = usePathname();
  return (
    <Sidebar collapsible="icon" mobileTitle={copy.mobileTitle} mobileDescription={copy.mobileDescription}>
      <SidebarHeader className="flex-row items-center justify-between gap-1 group-data-[collapsible=icon]:justify-center">
        <span className={`min-w-0 truncate px-2 py-1 text-ui font-semibold ${HIDDEN_WHEN_FOLDED}`}>{copy.product}</span>
        <SidebarFoldButton copy={copy} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu aria-label={copy.navigationLabel}>
              {NAVIGATION.map((item) => {
                const Icon = ICONS[item.key];
                const isActive = isActivePath(pathname, item.href);
                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={copy[item.key]} className="min-h-touch-target md:min-h-row-height">
                      <SidebarLink href={item.href} aria-current={isActive ? "page" : undefined}>
                        <Icon aria-hidden="true" strokeWidth={ICON_STROKE_WIDTH} />
                        <span>{copy[item.key]}</span>
                      </SidebarLink>
                    </SidebarMenuButton>
                    {item.key === "inbox" && inboxCount > 0 ? <SidebarMenuBadge>{inboxCount}</SidebarMenuBadge> : null}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {projectSections.length === 0 ? (
          <SidebarGroup className={HIDDEN_WHEN_FOLDED}>
            <SidebarGroupLabel>{copy.projects}</SidebarGroupLabel>
            <SidebarGroupContent>
              <p className="px-2 text-small text-muted-foreground">{copy.projectsEmpty}</p>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          projectSections.map((section) => {
            const name = section.group === null ? copy.projectsNoGroup : section.group.name;
            return (
              <SidebarGroup key={section.group?.id ?? "none"} data-group={section.group?.id ?? "none"} className={HIDDEN_WHEN_FOLDED}>
                <SidebarGroupLabel>
                  <span className="truncate" title={name}>
                    {name}
                  </span>
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu aria-label={name}>
                    {section.projects.map((project) => (
                      <SidebarProjectLink key={project.slug} project={project} pathname={pathname} />
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })
        )}
      </SidebarContent>
      <SidebarFooter className={HIDDEN_WHEN_FOLDED}>{footer}</SidebarFooter>
    </Sidebar>
  );
}

/**
 * The desktop menu's fold button, named for what it does next; a phone's sheet has its own close. The theme's trigger
 * until the theme ships a fold toggle of its own (SOFTURE/AI#1676).
 */
function SidebarFoldButton({ copy }: { readonly copy: AppMessages["shell"] }) {
  const { open, isMobile } = useSidebar();
  if (isMobile) {
    return null;
  }
  const label = open ? copy.collapseSidebar : copy.expandSidebar;
  return <SidebarTrigger label={label} title={label} aria-expanded={open} aria-keyshortcuts="Control+B Meta+B" className="shrink-0" />;
}

/**
 * Every link of the menu: choosing a page closes the phone's sheet, which would otherwise cover it (#399). Only a
 * navigation in this tab closes it, not a link opened in a new one; on a desktop there is no sheet to close.
 */
function SidebarLink(props: Omit<AppLinkProps, "onNavigate">) {
  const { setOpenMobile } = useSidebar();
  return <AppLink {...props} onNavigate={() => setOpenMobile(false)} />;
}

function SidebarProjectLink({ project, pathname }: { readonly project: SidebarProject; readonly pathname: string }) {
  const href = `/projects/${project.slug}`;
  const isActive = isActivePath(pathname, href);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={isActive} className="min-h-touch-target md:min-h-row-height">
        <SidebarLink href={href} aria-current={isActive ? "page" : undefined}>
          {project.statusIcon}
          <span className="truncate">{project.name}</span>
        </SidebarLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}
