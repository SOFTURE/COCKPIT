// Running a workflow is the owner's pick (#180, #318): only an admin starts a "Run workflow" broadcast. A signed-in
// teammate is sent to the landing page before the form is read, the forge is asked or anything is stored; an admin's
// run reaches the send rule marked as an admin's.
import { beforeEach, describe, expect, it, vi } from "vitest";

const MEMBER = { id: "user-teammate", email: "teammate@example.test", roles: [] as string[] };
const RUN_ID = "4e8a6f5b-7a9d-4ebf-8b3c-5d6e7f8091a2";
const IDLE = { status: "idle" as const, message: "" };

const auth = vi.hoisted(() => ({ isAdmin: false }));
const spies = vi.hoisted(() => ({
  sendFromPanel: vi.fn(),
  getForgeClient: vi.fn(),
  loadWatchedRepositories: vi.fn(),
  readChosenWorkflow: vi.fn(),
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
vi.mock("../../src/broadcast/send-from-panel.ts", () => ({ sendFromPanel: spies.sendFromPanel }));
vi.mock("../../src/projects/forge-access.ts", () => ({ getForgeClient: spies.getForgeClient }));
vi.mock("../../src/projects/load-repositories.ts", () => ({ loadWatchedRepositories: spies.loadWatchedRepositories }));
vi.mock("../../src/broadcast/read-chosen-workflow.ts", () => ({ readChosenWorkflow: spies.readChosenWorkflow }));

const { runWorkflowAction } = await import("../../app/(app)/actions/actions.ts");

function runForm(): FormData {
  const data = new FormData();
  data.set("broadcastId", RUN_ID);
  data.set("title", "Weekly quality review");
  data.set("workflow", ".github/workflows/quality.yml");
  data.append("project", "example-org/alpha-app");
  return data;
}

describe("runWorkflowAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // No forge access: the action skips the definitions read and goes straight to the send rule.
    spies.getForgeClient.mockReturnValue(null);
    spies.sendFromPanel.mockResolvedValue({ ok: false, message: "No forge access." });
  });

  it("sends a teammate who is not an admin to the landing page before anything is read or sent", async () => {
    auth.isAdmin = false;

    await expect(runWorkflowAction(IDLE, runForm())).rejects.toThrow("NEXT_REDIRECT /");

    expect(spies.getForgeClient).not.toHaveBeenCalled();
    expect(spies.loadWatchedRepositories).not.toHaveBeenCalled();
    expect(spies.sendFromPanel).not.toHaveBeenCalled();
  });

  it("passes an admin's run to the send rule as an admin's", async () => {
    auth.isAdmin = true;

    expect(await runWorkflowAction(IDLE, runForm())).toEqual({ status: "failed", message: "No forge access." });

    expect(spies.sendFromPanel).toHaveBeenCalledTimes(1);
    expect(spies.sendFromPanel).toHaveBeenCalledWith(
      expect.objectContaining({
        isSenderAdmin: true,
        broadcastId: RUN_ID,
        repositoryKeys: ["example-org/alpha-app"],
        content: { kind: "workflow", workflow: { path: ".github/workflows/quality.yml", inputs: {} } },
      }),
    );
  });
});
