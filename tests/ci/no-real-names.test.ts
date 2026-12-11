import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * SHA-256 digests of real account, project and server names that must never appear in the repository
 * (AGENTS.md, "Open source and generic"). Only digests are kept, so this list does not name them itself.
 * Matched against the lower-cased token. Add one with `printf "%s" <name> | sha256sum`.
 */
const REAL_NAME_DIGESTS = new Set([
  "322c17a9767595c517035ac24d757fe4abb7b5a30fe84aad8b7292f7d0858d7e",
  "90ce1491d8e2a04bb9b7806cd399d061564badcf73cc2eddb4dca7111decb811",
  "a597e427646d11fd52863a69a096f0edd4d1ea277a9fda4ab6e8aa1c41a72c9a",
  "4226d1a13e360d4cf4e50b99929a3dadbf08556fdce1b522879c249ae9a360af",
  "439d837cc1bc675b8d3ff155f799b1a4e1ff88597867e922ea2b1c9f9ce74b6e",
  "77ce2ed59448663c13b04a29dfd55f65ba57869fae88b9cbaa96df45c83e58d9",
  "617fdb16cf685c234f3ef3cfbe54acd9d7ac14929c0f14ff42d647b15dd8b666",
  "0603efa8e13dc2aa31cc3d1f1a84b0829157a264fafe9ee4c8b27c06b452b54d",
  "fe6a51938d1a3677df78cda32905e90400390ece1f5e2c9f2876d02809d0659f",
  "5be849be9b4d63fcca73a70d6d03567ca89ccde65636e284061de10af918d0c9",
]);

/** Digests matched against the token as written: names that are also a common word in another spelling. */
const CASE_SENSITIVE_REAL_NAME_DIGESTS = new Set(["2f959329544a25bc372db4f2165da8cfb1f13bd4b8347a09d46e28d513270c3c"]);

/** Files that only carry third-party data (registry package names). */
const SKIPPED_FILES = new Set(["package-lock.json"]);

const TOKEN_PATTERN = /[\p{L}\p{N}]+(?:[-_][\p{L}\p{N}]+)*/gu;

type NameDigests = { anyCase: ReadonlySet<string>; exactCase: ReadonlySet<string> };

const REAL_NAMES: NameDigests = { anyCase: REAL_NAME_DIGESTS, exactCase: CASE_SENSITIVE_REAL_NAME_DIGESTS };

function getDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isRealName(token: string, digests: NameDigests): boolean {
  return digests.anyCase.has(getDigest(token.toLowerCase())) || digests.exactCase.has(getDigest(token));
}

/** The 1-based line numbers of `text` that carry a real name. Never returns the name itself. */
function findRealNameLines(text: string, digests: NameDigests): number[] {
  return text.split("\n").flatMap((line, index) => {
    const tokens = line.match(TOKEN_PATTERN) ?? [];
    return tokens.some((token) => isRealName(token, digests)) ? [index + 1] : [];
  });
}

function isTextFile(content: Buffer): boolean {
  return !content.subarray(0, 8192).includes(0);
}

/** Every tracked text file, as `path:line` for each line that carries a real name. */
function findRealNamesInRepository(): string[] {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
  return files
    .filter((file) => !SKIPPED_FILES.has(file))
    .flatMap((file) => {
      const content = readFileSync(file);
      if (!isTextFile(content)) return [];
      return findRealNameLines(content.toString("utf8"), REAL_NAMES).map((line) => `${file}:${line}`);
    });
}

describe("real names in the repository", () => {
  const planted: NameDigests = { anyCase: new Set([getDigest("widgets-real")]), exactCase: new Set([getDigest("WIDGETS")]) };

  it("finds a planted name in any case, on the right line", () => {
    expect(findRealNameLines("first line\nsee acme/Widgets-Real here\n", planted)).toEqual([2]);
  });

  it("matches a case-sensitive name only in its own spelling", () => {
    expect(findRealNameLines("WIDGETS\nwidgets\nWidgets", planted)).toEqual([1]);
  });

  it("matches whole tokens only", () => {
    expect(findRealNameLines("widgets-real-extra and prewidgets-real", planted)).toEqual([]);
  });

  it("finds no real name in any tracked file", { timeout: 30_000 }, () => {
    expect(findRealNamesInRepository()).toEqual([]);
  });
});
