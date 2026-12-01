// COCKPIT's row standard for a list of things that have a page of their own (the owner's word, 2026-12-01): the closed
// row is the item's name as a link, a few notes (why it needs attention) and one line of very short result badges whose
// colour says done or not; its status, then an eye link to the item's page, stand in the right column. Clicking the
// row anywhere but the links folds it open to one table with every detail the badges leave out.
import { FoldRow, ICON_STROKE_WIDTH, ListItem, type DetailRow } from "@softure-ai/theme-notion";
import { Eye } from "lucide-react";
import type { ReactNode } from "react";
import { AppLink } from "./app-link.tsx";

export interface FoldListRowProps {
  /** The item's name, shown as the link to its page. */
  readonly name: string;
  /** The item's page inside the app. */
  readonly href: string;
  /** The eye link's accessible name ("Open <name>"). */
  readonly openLabel: string;
  /** The details table's accessible name. */
  readonly detailsLabel: string;
  readonly details: readonly DetailRow[];
  /** The short result badges, one or two words each; the details carry the rest. */
  readonly badges: ReactNode;
  /** Lines under the name that must be read without opening the row (why it is broken). */
  readonly notes?: ReactNode;
  /** The item's status, on top of the right column. */
  readonly status?: ReactNode;
  /** `data-*` attributes for the list item. */
  readonly attributes?: Readonly<Record<`data-${string}`, string>>;
}

const LINK_CLASS = "rounded-sm text-ui-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
const EYE_CLASS =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function FoldListRow({ name, href, openLabel, detailsLabel, details, badges, notes, status, attributes }: FoldListRowProps) {
  return (
    // The list draws the line between rows, so the FoldRow's own bottom line is dropped.
    <ListItem className="*:data-[slot=fold-row-with-actions]:border-b-0" {...attributes}>
      <FoldRow
        size="touch"
        align="start"
        sideLayout="inline"
        status={status}
        actions={
          <AppLink href={href} aria-label={openLabel} title={openLabel} className={EYE_CLASS} data-open-link="">
            <Eye aria-hidden="true" strokeWidth={ICON_STROKE_WIDTH} className="size-4" />
          </AppLink>
        }
        summary={
          <span className="grid w-full min-w-0 gap-1">
            <span className="min-w-0 break-words leading-6">
              <AppLink href={href} className={LINK_CLASS} data-name-link="">
                {name}
              </AppLink>
            </span>
            {notes}
            <span className="flex min-w-0 flex-wrap items-center gap-1.5" data-row-badges="">
              {badges}
            </span>
          </span>
        }
        detailsLabel={detailsLabel}
        details={details}
      />
    </ListItem>
  );
}
