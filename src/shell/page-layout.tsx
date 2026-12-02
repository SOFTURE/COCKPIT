// The one layout of every screen inside the app shell (CV-4): the theme's PageLayout (@softure-ai/theme-notion 0.31),
// full width, its page header (title, crumbs, description, actions) and the screen's sections below it, one gap apart.
// Screens pass the header's props flat. Titled sections use SectionCard. A test fails when a page under app/(app)/
// renders without it or caps its own width.
// A screen's status (how fresh its data is: a read badge, when it was read) goes in `status`: it shares one row with
// the actions, on the right, and keeps to the right when it wraps under them on a phone. The theme's header has no
// such slot yet (SOFTURE/AI#1625), so the row is composed into its `actions`.
import { PageLayout as ThemePageLayout, type PageHeaderProps } from "@softure-ai/theme-notion";
import type { ReactNode } from "react";

export interface PageLayoutProps extends Omit<PageHeaderProps, "children" | "className"> {
  /** What the screen's data is as of, shown on the actions row, on the right. */
  readonly status?: ReactNode;
  readonly children?: ReactNode;
}

export function PageLayout({ children, status, actions, ...header }: PageLayoutProps) {
  const row = hasContent(status) ? <ActionsRow actions={actions} status={status} /> : actions;
  return <ThemePageLayout header={{ ...header, actions: row }}>{children}</ThemePageLayout>;
}

function ActionsRow({ actions, status }: { readonly actions: ReactNode; readonly status: ReactNode }) {
  return (
    <div data-slot="page-actions-row" className="flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      {hasContent(actions) ? (
        <div data-slot="page-actions" className="flex flex-wrap gap-2">
          {actions}
        </div>
      ) : null}
      <div data-slot="page-status" className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-small">
        {status}
      </div>
    </div>
  );
}

function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false;
}
