import { fakeFetch } from "@softure-ai/testing";
import { describe, expect, it } from "vitest";
import { createForgeClient } from "../../src/forge/client.ts";
import { rememberFiles } from "../../src/forge/remember-files.ts";
import { TEST_FORGE_API } from "../support/fake-forge-routes.ts";

describe("a client that remembers files", () => {
  it("reads a file at one ref once, also while the first read runs, and another ref or path on its own", async () => {
    const forge = fakeFetch([{ method: "GET", url: /.*/, json: { name: "alpha-app" }, repeat: true }]);
    const client = rememberFiles(createForgeClient({ token: "t", baseUrl: TEST_FORGE_API, fetch: forge.fetch }));
    const read = (path: string, ref: string) => client.getJsonFile("example-org", "alpha-app", path, ref);

    const answers = await Promise.all([read("package.json", "main"), read("package.json", "main")]);
    expect(answers).toEqual([{ ok: true, value: { name: "alpha-app" } }, { ok: true, value: { name: "alpha-app" } }]);
    await read("package.json", "main");
    expect(forge.calls).toHaveLength(1);

    await read("package.json", "v1.0.0");
    await read("package-lock.json", "main");
    expect(forge.calls).toHaveLength(3);
  });
});
