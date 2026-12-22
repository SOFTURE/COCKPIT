import { describe, expect, it } from "vitest";
import { isAfterRelease } from "../../../src/state/owner-entries.ts";
import { isReleaseStatus } from "../../../src/state/release-status.ts";

describe("release phrases in Polish", () => {
  it("reads work waiting for a release as status", () => {
    expect(isReleaseStatus({ kind: "word", text: "release: AL-1, AL-2 czekają na wydanie" })).toBe(true);
    expect(isReleaseStatus({ kind: "decision", text: "Wydać i wdrożyć całą partię jednym deployem" })).toBe(true);
    expect(isReleaseStatus({ kind: "decision", text: "Wydać i wdrożyć dziś czy jutro?" })).toBe(false);
  });

  it("knows a step for after a release from one for before it", () => {
    expect(isAfterRelease({ kind: "step", text: "**AL-1**: owner step: Odśwież narzędzia konektora po wydaniu" })).toBe(true);
    expect(isAfterRelease({ kind: "step", text: "Po wdrożeniu odśwież narzędzia" })).toBe(true);
    expect(isAfterRelease({ kind: "step", text: "Ustaw sekret przed wydaniem, a potem sprawdź go po wdrożeniu" })).toBe(false);
    expect(isAfterRelease({ kind: "step", text: "Ustaw sekret, potem po wdrożeniu sprawdź stronę" })).toBe(false);
  });
});
