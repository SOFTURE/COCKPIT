import { describe, expect, it } from "vitest";
import { toStorableJson } from "../../modules/storable-json.ts";

describe("toStorableJson", () => {
  it("replaces U+0000 and unpaired surrogates, in keys and values", () => {
    expect(JSON.parse(toStorableJson({ "a\u0000": ["b\ud800c", "\udc00"] }))).toEqual({ "a\ufffd": ["b\ufffdc", "\ufffd"] });
  });

  it("keeps pairs, other escapes and the literal text \\u0000 as they are", () => {
    const value = { text: "\u{1f600} \\u0000 \\\\u0000 \u0001 \"quoted\"\n", none: null, count: 2 };
    expect(JSON.parse(toStorableJson(value))).toEqual(value);
  });
});
