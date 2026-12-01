// COCKPIT's row standard for a list of things that have a page of their own (the owner's word, 2026-12-01): the closed
// row is the item's name as a link with its very short result badges beside it on the same wrapping line (their colour
// says done or not), then a few notes (why it needs attention); its status, then an eye link to the item's page, stand
// in the right column. Clicking the row anywhere but the links folds it open to one table with every detail the badges
// leave out, each value in the colour of its state like the badges.
import { FoldRow, ICON_STROKE_WIDTH, ListItem, TONE_TEXT, type DetailRow, type Tone } from "@softure-ai/theme-notion";
import { Eye } from "lucide-react";
import type { ReactNode } from "react";
import { AppLink } from "./app-link.tsx";

/** A details row whose value can carry its state's colour (done green, failed red, waiting orange, unknown grey). */
export interface ToneDetailRow extends DetailRow {
  readonly tone?: Tone;
}

export interface FoldListRowProps {
  /** The item's name, shown as the link to its page. */
  readonly name: string;
  /** The item's page inside the app. */
  readonly href: string;
  /** The eye link's accessible name ("Open <name>"). */
  readonly openLabel: string;
  /** The details table's accessible name. */
  readonly detailsLabel: string;
  readonly details: readonly ToneDetailRow[];
  /** The short result badges, one or two words each, beside the name; the details carry the rest. */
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

/** The theme's table rows, a toned value wrapped in its tone's text colour (the theme's DetailRow has no tone yet). */
export function toDetailRows(details: readonly ToneDetailRow[]): DetailRow[] {
  return details.map(({ tone, ...row }) =>
    tone === undefined || row.value === null || row.value === undefined || row.value === ""
      ? row
      : {
          ...row,
          value: (
            <span className={TONE_TEXT[tone]} data-tone={tone}>
              {row.value}
            </span>
          ),
        },
  );
}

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
            <span className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-1" data-row-line="">
              <span className="min-w-0 break-words leading-6">
                <AppLink href={href} className={LINK_CLASS} data-name-link="">
                  {name}
                </AppLink>
              </span>
              <span className="flex min-w-0 grow basis-64 flex-wrap items-center gap-1.5" data-row-badges="">
                {badges}
              </span>
            </span>
            {notes}
          </span>
        }
        detailsLabel={detailsLabel}
        details={toDetailRows(details)}
      />
    </ListItem>
  );
}
