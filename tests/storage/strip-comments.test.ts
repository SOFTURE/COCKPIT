import { describe, expect, it } from "vitest";
import { stripComments } from "../../modules/strip-comments.ts";

describe("stripComments", () => {
  it.each([
    ['a message (<!-- language: pl -->"yes"<!-- /language -->) here', 'a message ("yes") here'],
    ["<!-- language: pl -->the tool `find_place`, new<!-- /language -->", "the tool `find_place`, new"],
    ["one <!-- note --> two", "one two"],
    ["one <!-- a\nlong `note` --> two", "one two"],
    ["<!-- only -->", ""],
    ["", ""],
  ])("removes the comments of %j and the spaces they leave", (text, expected) => {
    expect(stripComments(text)).toBe(expected);
  });

  it("removes an unclosed comment to the end", () => {
    expect(stripComments("text <!-- open")).toBe("text");
  });

  it("keeps a comment quoted in a code span", () => {
    expect(stripComments("wrap it in `<!-- language: pl -->` <!-- note -->")).toBe("wrap it in `<!-- language: pl -->`");
  });

  it("keeps line breaks, and a text without comments as written", () => {
    expect(stripComments("one<!-- a -->\n\ntwo")).toBe("one\n\ntwo");
    expect(stripComments("a  table ( x )")).toBe("a  table ( x )");
  });
});
