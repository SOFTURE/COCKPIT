// The JSON inside a marker COCKPIT writes into an issue (`<!-- cockpit: {...} -->`). An id in it comes from a watched
// repository: `<`, `>`, `{` and `}` inside its strings are written as JSON escapes, so an id can neither close the
// comment nor open another marker, and it reads back unchanged.
const STRING_PATTERN = /"(?:[^"\\]|\\.)*"/g;

export function formatMarkerJson(value: unknown): string {
  return JSON.stringify(value).replace(STRING_PATTERN, (text) =>
    text.replace(/[<>{}]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`),
  );
}
