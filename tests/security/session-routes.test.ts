// The JSON routes the screens read answer nobody without a session, before anything is read.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const spies = vi.hoisted(() => ({ loadWatchedRepositories: vi.fn(), loadCachedWorkflowListing: vi.fn(), loadScanProgress: vi.fn() }));

vi.mock("@softure-ai/auth/next", () => ({ getCurrentUser: () => Promise.resolve(auth.user) }));
vi.mock("../../src/projects/load-repositories.ts", () => ({ loadWatchedRepositories: spies.loadWatchedRepositories }));
vi.mock("../../src/broadcast/load-cached-workflow-listing.ts", () => ({ loadCachedWorkflowListing: spies.loadCachedWorkflowListing }));
vi.mock("../../src/scan/load-scan-progress.ts", () => ({ loadScanProgress: spies.loadScanProgress }));

const ROUTES = [
  ["/api/workflows", (await import("../../app/api/workflows/route.ts")).GET],
  ["/api/scan-progress", (await import("../../app/api/scan-progress/route.ts")).GET],
] as const;

beforeEach(() => {
  spies.loadWatchedRepositories.mockReset().mockResolvedValue([]);
  spies.loadCachedWorkflowListing.mockReset().mockResolvedValue([]);
  spies.loadScanProgress.mockReset().mockResolvedValue({});
});

describe.each(ROUTES)("GET %s", (_path, get) => {
  it("answers 401 without a session and reads nothing", async () => {
    auth.user = null;
    expect((await get()).status).toBe(401);
    for (const spy of Object.values(spies)) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("answers a signed-in member", async () => {
    auth.user = { id: "user-teammate" };
    expect((await get()).status).toBe(200);
  });
});
