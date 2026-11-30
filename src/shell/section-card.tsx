// A titled card of a screen, as on Settings: an h2 title, an optional count and one line of explanation, the
// section's action on the right, its content below. The card is a named region for assistive technology.
import { Badge, Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@softure-ai/theme-notion";
import type { ReactNode } from "react";

export interface SectionCardProps {
  readonly id: string;
  readonly title: string;
  readonly description?: ReactNode;
  readonly count?: number;
  readonly action?: ReactNode;
  /**
   * `wrap` moves the action under the title on a phone, for an action wider than a button (a progress bar); `stack`
   * moves it there at full width, for the card's one primary action.
   */
  readonly actionPlacement?: "side" | "wrap" | "stack";
  readonly children?: ReactNode;
}

const UNDER_TITLE_ON_PHONE = "max-sm:col-span-2 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-auto";
const ACTION_PLACEMENTS = {
  side: undefined,
  wrap: `${UNDER_TITLE_ON_PHONE} max-sm:justify-self-start`,
  stack: `${UNDER_TITLE_ON_PHONE} max-sm:justify-self-stretch`,
} as const satisfies Record<NonNullable<SectionCardProps["actionPlacement"]>, string | undefined>;

export function SectionCard({ id, title, description, count, action, actionPlacement = "side", children }: SectionCardProps) {
  // Under the title the action takes a row of its own, so the title and its line take the full width above it.
  const fullWidthOnPhone = action !== undefined && actionPlacement !== "side" ? "max-sm:col-span-2" : "";
  return (
    <Card aria-labelledby={id} role="region" className="gap-4 py-5">
      <CardHeader className="px-5">
        <CardTitle className={`flex min-w-0 items-center gap-2 ${fullWidthOnPhone}`.trim()}>
          <h2 id={id} className="text-heading-3">
            {title}
          </h2>
          {count === undefined ? null : (
            <Badge variant="tag" color="gray" data-count>
              {count}
            </Badge>
          )}
        </CardTitle>
        {description === undefined ? null : <CardDescription className={fullWidthOnPhone === "" ? undefined : fullWidthOnPhone}>{description}</CardDescription>}
        {action === undefined ? null : <CardAction className={ACTION_PLACEMENTS[actionPlacement]}>{action}</CardAction>}
      </CardHeader>
      {children === undefined ? null : <CardContent className="px-5">{children}</CardContent>}
    </Card>
  );
}
