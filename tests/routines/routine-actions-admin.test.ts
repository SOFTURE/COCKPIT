// A project's routines are configuration (#307, FR-16): only an admin adds one, replaces its token, tests it, switches
// it on or off or deletes it. A signed-in teammate is sent to the landing page before anything is read or stored;
// Retry of one issue's wake stays open to every member, since it answers rather than configures.
import { beforeEach, describe, expect, it, vi } from "vitest";

const REDIRECT = "NEXT_REDIRECT /";
const MEMBER = { id: "user-teammate", email: "teammate@example.test", roles: [] as string[] };

const auth = vi.hoisted(() => ({ isAdmin: false }));
const spies = vi.hoisted(() => ({
  getDatabase: vi.fn(),
  getWakeDependencies: vi.fn(),
  retryIssueWakeByNumber: vi.fn(),
  loadWatchedRepositories: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@softure-ai/auth/next", () => ({
  requireUser: () => Promise.resolve(MEMBER),
  authorizeRole: () =>
    Promise.resolve(auth.isAdmin ? { ok: true, value: { ...MEMBER, roles: ["admin"] } } : { ok: false, error: "auth.forbidden" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`NEXT_REDIRECT ${path}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("../../src/database.ts", () => ({ getDatabase: spies.getDatabase }));
vi.mock("../../src/projects/load-repositories.ts", () => ({ loadWatchedRepositories: spies.loadWatchedRepositories }));
vi.mock("../../src/routines/wake-access.ts", () => ({ getTokenBox: () => null, getWakeDependencies: spies.getWakeDependencies }));
vi.mock("../../src/routines/wake-issue.ts", () => ({ retryIssueWakeByNumber: spies.retryIssueWakeByNumber }));

const actions = await import("../../app/(app)/routines/actions.ts");
const IDLE = { status: "idle" as const, message: "" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}

const REF = { repositoryKey: "example-org/alpha-app", routineId: "7" };

const CHANGING_ACTIONS: ReadonlyArray<readonly [string, () => Promise<unknown>]> = [
  [
    "add",
    () =>
      actions.addRoutineAction(
        IDLE,
        form({ repositoryKey: REF.repositoryKey, name: "Coordinator", kind: "cockpit-issues", provider: "claude-code", "settings.triggerId": "trig_example", token: "fictional-routine-token-1234" }),
      ),
  ],
  ["replace the token of", () => actions.replaceRoutineTokenAction(IDLE, form({ ...REF, token: "fictional-routine-token-5678" }))],
  ["test", () => actions.testRoutineAction(IDLE, form(REF))],
  ["switch off", () => actions.setRoutineEnabledAction(form({ ...REF, enabled: "false" }))],
  ["delete", () => actions.deleteRoutineAction(form(REF))],
];

beforeEach(() => {
  auth.isAdmin = false;
  for (const spy of Object.values(spies)) {
    spy.mockReset();
  }
  spies.getDatabase.mockRejectedValue(new Error("test: the database is not part of this test"));
  spies.loadWatchedRepositories.mockResolvedValue([]);
  spies.getWakeDependencies.mockResolvedValue({});
  spies.retryIssueWakeByNumber.mockResolvedValue({ ok: true, value: undefined });
});

describe("the routine actions for a teammate who is not an admin", () => {
  it.each(CHANGING_ACTIONS)("cannot %s a routine: sent to the landing page before anything is read", async (_name, run) => {
    await expect(run()).rejects.toThrow(REDIRECT);
    expect(spies.getDatabase).not.toHaveBeenCalled();
    expect(spies.loadWatchedRepositories).not.toHaveBeenCalled();
  });

  it("can still retry the wake of one issue", async () => {
    await actions.retryIssueWakeAction(form({ repositoryKey: REF.repositoryKey, issueNumber: "42" }));
    expect(spies.retryIssueWakeByNumber).toHaveBeenCalledTimes(1);
    expect(spies.retryIssueWakeByNumber).toHaveBeenCalledWith({}, REF.repositoryKey, 42);
  });
});

describe("the routine actions for an admin", () => {
  it.each(CHANGING_ACTIONS)("pass the role check to %s a routine", async (_name, run) => {
    auth.isAdmin = true;
    // Past the check, each action reads the watched repositories or the database; the test stops it there.
    await run().catch((error: unknown) => {
      expect(String(error)).not.toContain(REDIRECT);
    });
    expect(spies.getDatabase.mock.calls.length + spies.loadWatchedRepositories.mock.calls.length).toBeGreaterThan(0);
  });
});
