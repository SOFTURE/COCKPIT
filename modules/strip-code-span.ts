/** The text without its backticks when the whole of it is one code span; a span that is only a part stays as written. */
export function stripCodeSpan(text: string): string {
  return /^`([^`]*)`$/.exec(text)?.[1] ?? text;
}
