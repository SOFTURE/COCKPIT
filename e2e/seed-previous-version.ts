// Fills an e2e database (e2e/prepare.ts) with what the version before release-freshness stored for the To release
// projects: watched, read and with deploy facts that carry no `freshness`, as production's database is on the day it is
// upgraded. e2e/release-upgrade.spec.ts opens the pages on it before any scan.
import { createDatabase, type Queryable } from "@softure-ai/db";
import { recordAdapterRead, type StoredAdapterResult } from "../modules/adapters/reads.ts";
import { recordForgeFacts } from "../modules/overview/facts.ts";
import { insertRepository } from "../modules/projects/queries.ts";
import { recordRead } from "../modules/projects/reads.ts";
import { DEPLOY_ADAPTER_ID } from "../src/adapters/deploy/deploy-state.ts";
import { createStateFixture } from "../tests/support/state-fixture.ts";
import { E2E_DATABASE_URL, PREVIOUS_VERSION_READ_AT, TO_RELEASE_REPOSITORIES } from "./fixtures.ts";

interface StoredProject {
  readonly name: string;
  readonly release: { readonly version: string; readonly date: string } | null;
  readonly deploy: StoredAdapterResult;
}

const AT = PREVIOUS_VERSION_READ_AT.toISOString();

const STORED_PROJECTS: readonly StoredProject[] = [
  {
    name: TO_RELEASE_REPOSITORIES.due,
    release: { version: "v2.0.0", date: AT },
    deploy: {
      status: "value",
      value: {
        production: { version: "v2.0.0", at: AT },
        last: { result: "passed", version: "v2.0.0", verify: "passed", failedStep: null, url: "https://forge.example.test/runs/911", at: AT },
        waiting: { release: "v2.0.0", merged: { count: 1, isLowerBound: false }, secrets: null },
      },
    },
  },
  {
    name: TO_RELEASE_REPOSITORIES.auto,
    release: null,
    deploy: {
      status: "value",
      value: {
        production: { version: "d4d4d4d", at: AT },
        last: { result: "passed", version: "d4d4d4d", verify: null, failedStep: null, url: "https://platform.example.test/9101", at: AT },
        waiting: null,
        platform: { name: "Vercel", siteUrl: null },
      },
    },
  },
  // Without a deploy workflow or a platform the earlier version stored that there was nothing to read.
  { name: TO_RELEASE_REPOSITORIES.fresh, release: { version: "v1.1.0", date: AT }, deploy: { status: "absent" } },
];

async function storeProject(db: Queryable, { name, release, deploy }: StoredProject): Promise<void> {
  const readAt = PREVIOUS_VERSION_READ_AT;
  const state = createStateFixture({ project: name.split("/")[1] ?? name, owner_queue: [], active_roadmap: null, open_changes: [] });
  const writes = [
    await insertRepository(db, { key: name, fullName: name, defaultBranch: "main", hasState: true, missingPermissions: [], checkedAt: readAt }),
    await recordRead(db, { key: name, status: "ok", issuesStatus: "ok", state, issues: [], readAt }),
    await recordForgeFacts(db, {
      key: name,
      release: { status: "ok", value: release },
      runs: { status: "ok", value: { ci: null, qualityReview: null } },
      doctor: { status: "ok", value: null },
      readAt,
    }),
    await recordAdapterRead(db, { key: name, adapter: DEPLOY_ADAPTER_ID, result: deploy, readAt }),
  ];
  for (const written of writes) {
    if (!written.ok) {
      throw new Error(`e2e seed: storing ${name} as the previous version did failed: ${written.error}`);
    }
  }
}

const handle = await createDatabase(E2E_DATABASE_URL);
try {
  for (const project of STORED_PROJECTS) {
    await storeProject(handle.db, project);
  }
} finally {
  await handle.close();
}
