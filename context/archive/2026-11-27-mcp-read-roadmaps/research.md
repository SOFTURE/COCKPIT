# Research: mcp-read-roadmaps

## How it works today
- The MCP server (`src/mcp/cockpit-server.ts`) registers three read tools for every token and `answer_entry` for a
  write token; every answer goes through `wrapAnswer` (indented JSON between the untrusted-data markers), every call
  through `runLoggedTool` (`withToolErrors`, refusals as `{ ok: false, error }` with hints from `messages/`).
- The tools read through `CockpitReader` (`src/mcp/cockpit-reader.ts`): `readInbox` and `readOverview`, wired in
  `src/mcp/create-server.ts` to the screens' loaders. The token page and the server share `MCP_TOOL_CATALOG`
  (`src/mcp/tool-catalog.ts`); `expectToolCatalogMatchesServer` pins parity in `tests/mcp/server.test.ts`.
- The overview row's `numbers.activeRoadmap` is the stored state's `active_roadmap` `{ slug, title, done, total }`
  (`src/overview/build-overview.ts`, `toNumbers`), read from the scan's last stored state (`read.state`).
- The full state contract is `projectStateSchema` (`src/state/state-schema.ts`); `parseStoredState`
  (`src/project-page/build-project-page.ts`) narrows a stored read. Active items carry `status`, `stage`, `detail`;
  queued items carry only `status`. State item lists can be shorter than `total` (the e2e fixtures do this).
- The roadmap page (`app/(app)/projects/[owner]/[name]/roadmaps/[slug]/page.tsx`) resolves the repository with
  `loadWatchedRepositories`, then `loadRoadmapView(repository, slug)`: one forge read of the file plus, for a queued
  roadmap, the open promotion issues; `null` for an unknown slug. `buildRoadmapView` parses sizes, orders, checks,
  heading; it has no `Goal` paragraph (`parseRoadmap` does not read it).
- `isPromotableItem` (`src/roadmap/promote-roadmap.ts`) is the open-item rule; `getRoadmapHref` gives the in-app path;
  `config.appOrigin` (`softure.config.ts`, `APP_ORIGIN`) is the app's origin, used by the digest for absolute links.

## Answers to the unknowns
- **`loadRoadmapView` inside the MCP route.** `create-server.ts` already imports `server-only` and the MCP tools
  already call `loadOverview`/`loadInbox`, which call `connection()` the same way; a route handler is request-time,
  so `connection()` resolves. The loader is called as is: no split, no second loader.
- **Where the list reads from.** A new reader entry returns each watched project's stored state, parsed with
  `parseStoredState`, from `findReads` (database only). The forge is never touched by the list.
- **Goal.** `parseRoadmap` gains `goal`: the paragraphs whose bold label starts with `Goal` (`**Goal (owner, …).** …`,
  `**Goal:** …`), or the first paragraph under a `## Goal` heading; joined with a blank line. `buildRoadmapView`
  carries it as `view.goal`; the answer falls back to the heading's subtitle (`splitRoadmapTitle`).

## Risks
- The list must stay on the scan: a test pins zero forge requests for `list_roadmaps`.
- Text from the projects (titles, goals, outcomes, stages, start conditions) is untrusted: both answers go through
  `wrapAnswer`, and a test pins an injected marker staying inside.
- CT-40 runs in parallel; it touches none of these files (messages: own block per item).
