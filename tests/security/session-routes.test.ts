// The JSON routes the screens read answer nobody without a session, before anything is read.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null }));
const spies = vi.hoisted(() => ({ loadWatchedRepositories: vi.fn(), loadCachedWorkflowListing: vi.fn(), loadScanProgress: vi.fn() }));

vi.mock("@softure-ai/auth/next", () => ({ getCurrentUser: () => Promise.resolve(auth.user) }));
vi.mock("../../src/projects/load-repositories.ts", () => ({ loadWatchedRepositories: spies.loadWatchedRepositories }));
vi.mock("../../src/broadcast/load-cached-workflow-listing.ts", () => ({ loadCachedWorkflowListing: spies.loadCachedWorkflowListing }));
vi.mock("../../src/scan/load-scan-progress.ts", () => ({ loadScanProgress: spies.loadScanProgress }));

const MONITORING = "/api/projects/[owner]/[name]/monitoring";
const params = Promise.resolve({ owner: "example-org", name: "alpha-app" });
const alerts = await import("../../app/api/projects/[owner]/[name]/monitoring/alerts/route.ts");
const lines = await import("../../app/api/projects/[owner]/[name]/monitoring/lines/route.ts");
const series = await import("../../app/api/projects/[owner]/[name]/monitoring/series/route.ts");
const request = new Request("https://cockpit.example.test/?window=24h");

/** Each route, and what it answers a member: the Monitoring ones find no such project in an empty list. */
const ROUTES = [
  ["/api/workflows", (await import("../../app/api/workflows/route.ts")).GET, 200],
  ["/api/scan-progress", (await import("../../app/api/scan-progress/route.ts")).GET, 200],
  [`${MONITORING}/alerts`, () => alerts.GET(request, { params }), 404],
  [`${MONITORING}/lines`, () => lines.GET(request, { params }), 404],
  [`${MONITORING}/series`, () => series.GET(request, { params }), 404],
] as const;

beforeEach(() => {
  spies.loadWatchedRepositories.mockReset().mockResolvedValue([]);
  spies.loadCachedWorkflowListing.mockReset().mockResolvedValue([]);
  spies.loadScanProgress.mockReset().mockResolvedValue({});
});

describe.each(ROUTES)("GET %s", (_path, get, answer) => {
  it("answers 401 without a session and reads nothing", async () => {
    auth.user = null;
    expect((await get()).status).toBe(401);
    for (const spy of Object.values(spies)) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  it("answers a signed-in member", async () => {
    auth.user = { id: "user-teammate" };
    expect((await get()).status).toBe(answer);
  });
});
