// The shared client read of slow data (src/shell/use-client-read.ts): the route's JSON narrowed by the part's schema;
// a refused answer, a shape the schema rejects and a lost connection all read as failed.
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { readRoute } from "../../src/shell/use-client-read.ts";

const schema = z.object({ names: z.array(z.string()) });

function answer(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(Response.json(body, { status }))));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readRoute", () => {
  it("answers the narrowed value and reads without the browser cache", async () => {
    answer(200, { names: ["example-org/alpha-app"] });
    expect(await readRoute("/api/example", schema)).toEqual({ status: "loaded", value: { names: ["example-org/alpha-app"] } });
    expect(fetch).toHaveBeenCalledWith("/api/example", { cache: "no-store" });
  });

  it("answers failed for a refused answer", async () => {
    answer(401, { error: "auth.unauthorized" });
    expect(await readRoute("/api/example", schema)).toEqual({ status: "failed" });
  });

  it("answers failed for a shape the schema rejects", async () => {
    answer(200, { names: "example-org/alpha-app" });
    expect(await readRoute("/api/example", schema)).toEqual({ status: "failed" });
  });

  it("answers failed for a lost connection", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("network"))));
    expect(await readRoute("/api/example", schema)).toEqual({ status: "failed" });
  });
});
