// A forge client that reads each JSON file once: two adapters of one project's scan that need the same file (the main
// branch's lockfile) share one request. Made per project and scan, so nothing outlives the read it came from.
import type { ForgeClient, ForgeRead } from "./client.ts";

export function rememberFiles(client: ForgeClient): ForgeClient {
  const files = new Map<string, Promise<ForgeRead<unknown>>>();
  return {
    ...client,
    getJsonFile: (owner, name, path, ref) => {
      const key = JSON.stringify([owner, name, path, ref]);
      const read = files.get(key) ?? client.getJsonFile(owner, name, path, ref);
      files.set(key, read);
      return read;
    },
  };
}
