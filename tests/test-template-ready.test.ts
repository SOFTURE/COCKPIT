// The run's migrated database template exists before any test file asks for a database (issue #332): first-wave files
// that each migrated it in a `beforeEach` under a busy machine ran past the 10 s hook budget.
import { readdir } from "node:fs/promises";
import { TEMPLATE_DIR_VARIABLE } from "@softure-ai/db/testing";
import { describe, expect, it } from "vitest";

describe("the test database template", () => {
  it("is migrated and stored by the global setup before this file opens a database", async () => {
    const dir = process.env[TEMPLATE_DIR_VARIABLE];
    expect(dir).toBeTypeOf("string");
    const stored = (await readdir(dir ?? "")).filter((name) => name.endsWith(".tar"));
    expect(stored).toHaveLength(1);
  });
});
