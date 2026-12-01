import { Badge } from "@softure-ai/theme-notion";
import { Children, type ReactNode } from "react";

/** A roadmap item's ID (`LT-1`) as a grey tag, the same on the project page and the roadmap view. */
export function ItemIdBadge({ id }: { readonly id: string }) {
  return (
    <Badge variant="tag" color="gray" className="font-mono tabular-nums" data-item-id>
      {id}
    </Badge>
  );
}

export interface ItemIdColumnsProps {
  readonly id: string;
  /** The row's first line, beside the ID. */
  readonly title: ReactNode;
  /** The lines under the title (status detail, outcome, links); they start where the title's text starts. */
  readonly children?: ReactNode;
}

/**
 * COCKPIT's layout for a row led by a roadmap item's ID: the ID tag in its own column (at least 64 px, so short IDs line
 * up from row to row and a long one never overlaps) and everything else in the column beside it. Nothing ever sits
 * under the ID tag.
 */
export function ItemIdColumns({ id, title, children }: ItemIdColumnsProps) {
  // `Children.toArray` drops empty slots (`null`, `false`), so a row whose lines are all absent gets no body.
  const hasBody = Children.toArray(children).length > 0;
  return (
    <span className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1" data-id-columns>
      <span className="flex h-6 min-w-16 items-center" data-id-columns-id>
        <ItemIdBadge id={id} />
      </span>
      <span className="col-start-2 min-w-0 break-words leading-6" data-id-columns-title>
        {title}
      </span>
      {hasBody ? (
        <span className="col-start-2 grid min-w-0 gap-y-1" data-id-columns-body>
          {children}
        </span>
      ) : null}
    </span>
  );
}
