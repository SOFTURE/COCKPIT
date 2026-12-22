// A form sends every line break of a text as CRLF. The texts COCKPIT stores, compares and counts use LF, as they were
// typed and as the projects write them.
export function toLineFeeds(text: string): string {
  return text.replaceAll("\r\n", "\n");
}
