// The commands the README gives an operator, run as processes: the owner's account and then each teammate's with the
// same script (FR-16), and the job worker as its own process.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const run = promisify(execFile);

describe("create-account", () => {
  let directory: string;

  const runScript = (script: string, ...args: string[]) =>
    run(process.execPath, ["--import", "tsx", script, ...args], { env: { ...process.env, DATABASE_URL: `pglite://${join(directory, "db")}` } });

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "cockpit-create-account-"));
    await runScript("scripts/migrate.ts");
    await runScript("scripts/create-account.ts", "--email=owner@example.com", "--commit");
  }, 60_000);

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it.each(["scripts/create-account.ts", "scripts/ops/create-account.ts"])("creates a teammate's account after the owner's (%s)", async (script) => {
    // A dry run: it inserts the account, reports it and rolls back, and exits 1 when it refuses.
    const { stdout } = await runScript(script, "--email=teammate@example.com");
    expect(stdout).toContain('"accounts":2');
  });
});

describe("npm run worker", () => {
  let directory: string;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), "cockpit-worker-"));
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it("loads the job worker outside the production image", async () => {
    const { scripts } = JSON.parse(await readFile("package.json", "utf8")) as { scripts: { worker: string } };
    const [command, ...args] = scripts.worker.split(" ");
    expect(command).toBe("tsx");
    // The health check of a worker that is not running: it loads every handler, then exits 1 for the missing beat.
    const outcome = await run(process.execPath, ["--import", "tsx", ...args, "--health"], { env: { ...process.env, TMPDIR: directory } }).catch((error: unknown) => error);
    expect(outcome).toMatchObject({ stderr: expect.stringContaining("health file is missing") as string });
  });
});
