/** A code span, or an HTML comment; an unclosed comment runs to the end of the text. Read in linear time. */
const CODE_OR_COMMENT_RE = /`[^`]+`|<!--[\s\S]*?(?:-->|$)/g;

/**
 * A project's own text as it is shown, without its HTML comments (`<!-- language: pl -->` markers and notes for
 * agents) and the spaces they leave. A comment quoted in a code span is text, and line breaks stay.
 */
export function stripComments(text: string): string {
  if (!text.includes("<!--")) {
    return text.trim();
  }
  return text
    .replace(CODE_OR_COMMENT_RE, (match) => (match.startsWith("`") ? match : ""))
    .replace(/[^\S\n]{2,}/g, " ")
    .replaceAll("( ", "(")
    .replaceAll(" )", ")")
    .trim();
}
