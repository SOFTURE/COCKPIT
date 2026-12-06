// The fake forge's HTTP servers. Playwright's `request` context keeps a connection alive between a test's calls to
// the fake forge's control endpoints and reuses it seconds later. Node closes an idle keep-alive socket after
// `keepAliveTimeout` (5 s by default); a request written on the socket as it closes ends in ECONNRESET
// (SOFTURE/COCKPIT#290). The fake forge lives only for one e2e run, so it never closes an idle socket: its clients do.
import { createServer, type RequestListener, type Server } from "node:http";

/** `0` turns Node's idle keep-alive timeout off: an idle socket stays open until its client closes it. */
export const FAKE_FORGE_KEEP_ALIVE_TIMEOUT_MS = 0;

/** Creates a fake-forge HTTP server that keeps idle keep-alive connections open for its clients to reuse. */
export function createFakeForgeServer(listener: RequestListener): Server {
  const server = createServer(listener);
  server.keepAliveTimeout = FAKE_FORGE_KEEP_ALIVE_TIMEOUT_MS;
  return server;
}
