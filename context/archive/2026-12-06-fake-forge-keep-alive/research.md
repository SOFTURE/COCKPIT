# Research: fake-forge-keep-alive

## How the fake forge serves today
- `e2e/fake-forge.ts` ends with two `createServer(answer)` calls (services port, then forge port), both with Node's
  defaults: `keepAliveTimeout` 5 000 ms, `headersTimeout` 60 000 ms. Playwright starts it as a `webServer`
  (`playwright.config.ts`).
- Specs call its control endpoints (`/__runs/…`, `/__label-hold/…` and others) through Playwright's `request`
  context, which keeps the connection alive between calls (34 `request.*` calls under `e2e/`).

## Reproduction (Node 22.23.5)
- A raw socket sends a request, idles 6 s, then sends a second request on the same socket. With the default server
  the first answer carries `Keep-Alive: timeout=5`, and the second write ends in `read ECONNRESET`: the exact error of
  #290. With `keepAliveTimeout = 0` the second request is answered and no `Keep-Alive: timeout` hint is sent.
- `keepAliveTimeout = 0` does not make an idle socket fall under `headersTimeout`: the same script with
  `headersTimeout` lowered to 2 s still answers the request after 6 s idle.

## Other servers
- `e2e/cli.spec.ts` `startEdge` serves the CLI's short-lived `fetch` calls (one process per call): no reuse, no race.
- The app's own reads of the fake forge use undici, whose client-side idle timeout (4 s) is shorter than the old 5 s
  server timeout and unaffected by turning the server's off.

## Unknowns
None.
