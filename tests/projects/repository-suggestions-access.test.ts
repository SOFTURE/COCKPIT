// The repositories the forge token can read are the admin's to see (FR-16): a teammate's request is refused before
// the forge or the database is asked.
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ isAdmin: false }));
const spies = vi.hoisted(() => ({ loadWatchedRepositories: vi.fn(), loadRepositorySuggestions: vi.fn() }));

vi.mock("@softure-ai/auth/next", () => ({
  authorizeRole: () => Promise.resolve(auth.isAdmin ? { ok: true, value: { id: "user-owner" } } : { ok: false, error: "auth.forbidden" }),
}));
vi.mock("../../src/projects/load-repositories.ts", () => ({ loadWatchedRepositories: spies.loadWatchedRepositories }));
vi.mock("../../src/projects/load-repository-suggestions.ts", () => ({ loadRepositorySuggestions: spies.loadRepositorySuggestions }));

const { GET } = await import("../../app/api/repository-suggestions/route.ts");

beforeEach(() => {
  spies.loadWatchedRepositories.mockReset().mockResolvedValue([]);
  spies.loadRepositorySuggestions.mockReset().mockResolvedValue({ repositories: ["example-org/alpha-app"] });
});

describe("GET /api/repository-suggestions", () => {
  it("refuses a teammate with 403 and reads nothing", async () => {
    auth.isAdmin = false;
    const response = await GET();
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "auth.forbidden" });
    expect(spies.loadWatchedRepositories).not.toHaveBeenCalled();
    expect(spies.loadRepositorySuggestions).not.toHaveBeenCalled();
  });

  it("answers an admin", async () => {
    auth.isAdmin = true;
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ repositories: ["example-org/alpha-app"] });
  });
});
