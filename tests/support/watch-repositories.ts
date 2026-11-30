import type { Queryable } from "@softure-ai/db";
import { insertRepository } from "../../modules/projects/queries.ts";
import { TEST_START } from "./test-context.ts";

/** Watches each repository, as Settings would: rows that hang off a repository (routines, reads) need it first. */
export async function watchRepositories(db: Queryable, keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    const inserted = await insertRepository(db, {
      key,
      fullName: key,
      defaultBranch: "main",
      hasState: true,
      missingPermissions: [],
      checkedAt: TEST_START,
    });
    if (!inserted.ok) {
      throw new Error(`watchRepositories: watching ${key} failed (${inserted.error})`);
    }
  }
}
