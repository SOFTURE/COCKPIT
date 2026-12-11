// A Vitest `globalSetup` that migrates the run's database template once, in the main process, before any worker starts
// (issue #332). `@softure-ai/db/testing/global-setup` only names the run's template folder: the first test files to
// open a database each migrated the template themselves, at the same time, inside their `beforeEach`, and under a busy
// machine (the pre-push hook) that ran past the 10 s hook budget. Listed after the package's setup, so its folder is
// set. Remove once the package's global setup builds the templates itself (SOFTURE/AI#1756).
import { createTestDatabase } from "@softure-ai/db/testing";
import config from "../../softure.config.ts";

export default async function buildTestTemplate(): Promise<void> {
  const database = await createTestDatabase(config.modules);
  await database.close();
}
