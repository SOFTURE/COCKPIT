// The Repository field's list crosses the network as JSON: the schema turns the read time back into a Date.
import { describe, expect, it } from "vitest";
import { repositorySuggestionsSchema } from "../../src/projects/repository-suggestions-route.ts";

describe("repositorySuggestionsSchema", () => {
  it("takes a listed answer back with its read time as a Date", () => {
    const readAt = new Date("2026-12-01T13:00:00Z");
    const sent = JSON.parse(JSON.stringify({ kind: "listed", names: ["example-org/alpha-app"], readAt })) as unknown;
    expect(repositorySuggestionsSchema.parse(sent)).toEqual({ kind: "listed", names: ["example-org/alpha-app"], readAt });
  });

  it("takes an unavailable answer as it is and rejects an unknown kind", () => {
    expect(repositorySuggestionsSchema.parse({ kind: "unavailable" })).toEqual({ kind: "unavailable" });
    expect(repositorySuggestionsSchema.safeParse({ kind: "other" }).success).toBe(false);
  });
});
