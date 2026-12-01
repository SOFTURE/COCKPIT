// An owner entry's text split for the inbox's compact row and its detail dialog: a short title for the row, the full
// text without its repeated item ID, and the roadmap it was carried over from. The text is the project's own line
// (state.json `owner_queue[].text`), so the title is derived from it until the projects write one of their own
// (SOFTURE/SKILLS#118).

export interface EntrySummary {
  /** One short line for the row: the entry's first clause, or its opening words cut at a word. */
  readonly title: string;
  /** The whole text for the dialog, without the leading `**ID**:` and the trailing "(carried over from …)". */
  readonly body: string;
  /** The roadmap the entry was carried over from (`cockpit-v4`); null when the text does not say. */
  readonly origin: string | null;
}

/** A title longer than this is cut at a word and ends with "…". */
export const MAX_TITLE_LENGTH = 80;
/** A first clause shorter than this many words says too little to stand alone as the title. */
const MIN_CLAUSE_WORDS = 3;

const ORIGIN_PATTERN = /\s*\(carried over from ([^)]+)\)\s*$/;
// `**CT-10**:`, `**CMP-21** (optional):`, `CT-10:` at the start of the text.
const ITEM_PREFIX_PATTERN = /^(?:\*\*([^*]+)\*\*|([A-Z][A-Z0-9]*-\d+))(\s*\([^)]*\))?\s*:\s*/;

function stripItemPrefix(text: string, item: string | null): { readonly text: string; readonly qualifier: string } {
  const match = ITEM_PREFIX_PATTERN.exec(text);
  const named = match?.[1] ?? match?.[2];
  if (match === null || named === undefined || (item !== null && named.trim() !== item)) {
    return { text, qualifier: "" };
  }
  return { text: text.slice(match[0].length), qualifier: match[3]?.trim() ?? "" };
}

/** The text up to its first `:`, `;` or `,` that sits outside a code span; null when there is none. */
function getFirstClause(text: string): string | null {
  let isInCode = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === "`") {
      isInCode = !isInCode;
    } else if (!isInCode && (character === ":" || character === ";" || character === ",")) {
      return text.slice(0, index);
    }
  }
  return null;
}

function cutAtWord(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  const cut = text.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word !== "").length;
}

export function getEntrySummary(text: string, item: string | null): EntrySummary {
  const trimmed = text.trim();
  const originMatch = ORIGIN_PATTERN.exec(trimmed);
  const withoutOrigin = originMatch === null ? trimmed : trimmed.slice(0, originMatch.index).trimEnd();
  const { text: prefixless, qualifier } = stripItemPrefix(withoutOrigin, item);
  // The item named again at the end (`… (RMA-5)`) is on the row already.
  const body = item === null ? prefixless : prefixless.replace(new RegExp(`\\s*\\(${item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)$`), "");
  const clause = getFirstClause(body)?.trim() ?? null;
  const base = clause !== null && countWords(clause) >= MIN_CLAUSE_WORDS ? clause : body;
  const title = cutAtWord(capitalize(qualifier === "" ? base : `${base} ${qualifier}`), MAX_TITLE_LENGTH);
  return { title: title === "" ? trimmed : title, body: capitalize(body === "" ? trimmed : body), origin: originMatch?.[1]?.trim() ?? null };
}
