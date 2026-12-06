// COCKPIT's standard for a row's cluster of result badges (the owner's word, 2026-12-06: the badges took too much room):
// only the states that need attention (warning, danger) show as their own badge; every other state (done, neutral,
// unknown) folds into one short summary badge, `OK: N`, whose hint names them. A single quiet state shows as itself.
// The folded states stay in the row for screen readers, visually hidden, each with its hint and `data-*` state attribute.
import { ResultBadge, type Tone } from "@softure-ai/theme-notion";
import { Fragment } from "react";
import { fillMessage, type AppMessages } from "../../messages/index.ts";

type Copy = AppMessages["compactBadges"];

/** One state of a row as a short badge. */
export interface CompactBadgeItem {
  readonly key: string;
  readonly tone: Tone;
  readonly text: string;
  /** The badge's hint; the text when missing. */
  readonly title?: string;
  /** `data-*` attributes that name the state (`data-doctor="ok"`). */
  readonly attributes?: Readonly<Record<`data-${string}`, string>>;
}

export interface SplitCompactBadges {
  /** The states shown as their own badge, in their order. */
  readonly shown: readonly CompactBadgeItem[];
  /** The states folded into the summary, in their order. */
  readonly folded: readonly CompactBadgeItem[];
}

/** Whether a state needs the owner's attention: waiting or missing (warning) and failed (danger). */
export function isAttentionTone(tone: Tone): boolean {
  return tone === "warning" || tone === "danger";
}

/** Splits the states into the ones shown in full and the ones folded into the summary; one quiet state is not folded. */
export function splitCompactBadges(items: readonly CompactBadgeItem[]): SplitCompactBadges {
  const quiet = items.filter((item) => !isAttentionTone(item.tone));
  if (quiet.length < 2) {
    return { shown: items, folded: [] };
  }
  return { shown: items.filter((item) => isAttentionTone(item.tone)), folded: quiet };
}

/** The summary's tone: green when any folded state is done, otherwise muted. */
export function getSummaryTone(folded: readonly CompactBadgeItem[]): Tone {
  return folded.some((item) => item.tone === "success") ? "success" : "muted";
}

/** The summary's hint: the folded states' words, comma separated. */
export function getSummaryHint(folded: readonly CompactBadgeItem[]): string {
  return folded.map((item) => item.text).join(", ");
}

function FullBadge({ item }: { readonly item: CompactBadgeItem }) {
  return (
    <ResultBadge tone={item.tone} title={item.title ?? item.text} {...item.attributes}>
      {item.text}
    </ResultBadge>
  );
}

export function CompactBadges({ items, copy }: { readonly items: readonly CompactBadgeItem[]; readonly copy: Copy }) {
  const { shown, folded } = splitCompactBadges(items);
  return (
    <>
      {shown.map((item) => (
        <FullBadge key={item.key} item={item} />
      ))}
      {folded.length === 0 ? null : (
        <ResultBadge tone={getSummaryTone(folded)} title={getSummaryHint(folded)} data-badge-summary={String(folded.length)}>
          {fillMessage(copy.summary, { count: folded.length })}
          <span className="sr-only">
            {`: ${copy.foldedLabel} `}
            {folded.map((item, index) => (
              <Fragment key={item.key}>
                {index === 0 ? null : ", "}
                <span data-folded-badge="" data-tone={item.tone} title={item.title ?? item.text} {...item.attributes}>
                  {item.text}
                </span>
              </Fragment>
            ))}
          </span>
        </ResultBadge>
      )}
    </>
  );
}
