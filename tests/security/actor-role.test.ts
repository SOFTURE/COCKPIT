// Retry and delete of a broadcast, and every change of a scheduled task, are the owner's of that broadcast or task or an
// admin's (#308, #311, #318, #319). The rules are tested where they live; here, that each action hands them the role the
// session really has.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ isAdmin: false }));
const rules = vi.hoisted(() => {
  const refuse = () => Promise.resolve({ ok: false, error: "scheduled.not_allowed" });
  return {
    retryBroadcastSend: vi.fn(() => Promise.resolve({ ok: false, error: "broadcast.retry_not_allowed" })),
    deleteBroadcast: vi.fn(() => Promise.resolve({ ok: true, value: false })),
    editScheduledTask: vi.fn(refuse),
    removeScheduledTask: vi.fn(refuse),
    runScheduledTaskNow: vi.fn(refuse),
    setScheduledTaskPause: vi.fn(refuse),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@softure-ai/auth/next", () => ({
  requireUser: () => Promise.resolve({ id: "user-1", email: "member@example.test", displayName: null }),
  hasRole: (role: string) => Promise.resolve(role === "admin" && auth.isAdmin),
}));
vi.mock("../../src/database.ts", () => ({ getDatabase: () => Promise.resolve({ db: {} }) }));
vi.mock("../../src/projects/forge-access.ts", () => ({ getForgeClient: () => null }));
vi.mock("../../src/routines/wake-access.ts", () => ({ getWakeDependencies: () => Promise.resolve(null) }));
vi.mock("../../src/scheduled/scheduled-run-access.ts", () => ({ getScheduledRunDependencies: () => Promise.resolve({}) }));
vi.mock(import("../../src/broadcast/send-broadcast.ts"), async (load) => ({ ...(await load()), retryBroadcastSend: rules.retryBroadcastSend as never }));
vi.mock(import("../../modules/projects/broadcasts.ts"), async (load) => ({ ...(await load()), deleteBroadcast: rules.deleteBroadcast as never }));
vi.mock(import("../../src/scheduled/save-scheduled-task.ts"), async (load) => ({ ...(await load()), editScheduledTask: rules.editScheduledTask as never }));
vi.mock(import("../../src/scheduled/delete-scheduled-task.ts"), async (load) => ({ ...(await load()), removeScheduledTask: rules.removeScheduledTask as never }));
vi.mock(import("../../src/scheduled/run-scheduled-task.ts"), async (load) => ({ ...(await load()), runScheduledTaskNow: rules.runScheduledTaskNow as never }));
vi.mock(import("../../src/scheduled/pause-scheduled-task.ts"), async (load) => ({ ...(await load()), setScheduledTaskPause: rules.setScheduledTaskPause as never }));

const broadcast = await import("../../app/(app)/broadcast/actions.ts");
const scheduled = await import("../../app/(app)/scheduled/actions.ts");

const ID = "6c3f1d2a-8b4e-4c1a-9e7f-0a1b2c3d4e5f";
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
};
const task = { taskId: ID, title: "Check", prompt: "Run it", runAt: "2026-11-09T08:00", project: "example-org/alpha-app", paused: "true" };

const ACTIONS = [
  ["retryBroadcastSendAction", rules.retryBroadcastSend, () => broadcast.retryBroadcastSendAction(form({ broadcastId: ID, repository: "example-org/alpha-app" }))],
  ["editScheduledTaskAction", rules.editScheduledTask, () => scheduled.editScheduledTaskAction({ status: "idle" }, form(task))],
  ["deleteScheduledTaskAction", rules.removeScheduledTask, () => scheduled.deleteScheduledTaskAction(form(task))],
  ["runScheduledTaskNowAction", rules.runScheduledTaskNow, () => scheduled.runScheduledTaskNowAction(form(task))],
  ["setScheduledTaskPauseAction", rules.setScheduledTaskPause, () => scheduled.setScheduledTaskPauseAction(form(task))],
] as const;

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each([false, true])("with the admin role %s", (isAdmin) => {
  beforeEach(() => {
    auth.isAdmin = isAdmin;
  });

  it.each(ACTIONS)("%s acts as the signed-in member with that role", async (_name, rule, act) => {
    await act();
    expect(rule).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(rule.mock.calls[0])).toContain(JSON.stringify({ userId: "user-1", isAdmin }));
  });

  it("deleteBroadcastAction deletes any broadcast only for an admin", async () => {
    await broadcast.deleteBroadcastAction(form({ broadcastId: ID }));
    expect(rules.deleteBroadcast.mock.calls).toEqual([[{}, ID, isAdmin ? { kind: "any" } : { kind: "sender", userId: "user-1" }]]);
  });
});
