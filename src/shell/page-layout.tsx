// The one layout of every screen inside the app shell (CV-4): the theme's PageLayout (@softure-ai/theme-notion 0.31),
// full width, its page header (title, crumbs, description, actions) and the screen's sections below it, one gap apart.
// Screens pass the header's props flat. Titled sections use SectionCard. A test fails when a page under app/(app)/
// renders without it or caps its own width.
// A screen's status (how fresh its data is: a read badge, when it was read) goes in `status`: it shares one row with
// the actions, on the right, and keeps to the right when it wraps under them on a phone. The theme's header has no
// such slot yet (SOFTURE/AI#1625), so the row is composed into its `actions`.
// `actionsPlacement="title-row"` puts a screen's quiet secondary action (a history link) on the title's row, on the
// right, from md up, and under the description on a phone. The theme's header has no such option yet
// (SOFTURE/AI#1652), so the header's grid is set here; the actions wrapper is the header's last child.
import { PageLayout as ThemePageLayout, type PageHeaderProps } from "@softure-ai/theme-notion";
import type { ReactNode } from "react";

export interface PageLayoutProps extends Omit<PageHeaderProps, "children" | "className"> {
  /** What the screen's data is as of, shown on the actions row, on the right. */
  readonly status?: ReactNode;
  /** `below` (default): the actions under the description. `title-row`: on the title's row, right, from md up. */
  readonly actionsPlacement?: "below" | "title-row";
  readonly children?: ReactNode;
}

/** The header as a two-column grid from md up: everything in column 1, the actions (its last child) in column 2. */
const TITLE_ROW_HEADER =
  "md:grid md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-4 md:[&>*:not(:last-child)]:col-start-1 md:[&>:last-child]:col-start-2 md:[&>:last-child]:mt-0 md:[&>:last-child]:self-center";

export function PageLayout({ children, status, actions, actionsPlacement = "below", ...header }: PageLayoutProps) {
  const row = hasContent(status) ? <ActionsRow actions={actions} status={status} /> : actions;
  const hasCrumbs = header.crumbs !== undefined && header.crumbs.length > 0;
  // The actions share the title's row: the first row, or the second under the crumbs.
  const className =
    actionsPlacement === "title-row" && hasContent(row)
      ? `${TITLE_ROW_HEADER} ${hasCrumbs ? "md:[&>:last-child]:row-start-2" : "md:[&>:last-child]:row-start-1"}`
      : undefined;
  return <ThemePageLayout header={{ ...header, actions: row, ...(className === undefined ? {} : { className }) }}>{children}</ThemePageLayout>;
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
