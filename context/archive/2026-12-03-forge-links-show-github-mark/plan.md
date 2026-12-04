# Plan: forge-links-show-github-mark

## Approach
One shared link, `OutboundLink` in `src/shell/outbound-link.tsx`, renders every text link that leaves COCKPIT through the
theme's `ExternalTextLink`. It picks the icon by the link's host: the forge (`github.com` or the configured forge web
origin) gets `<GitHubIcon />` and the hint "opens GitHub in a new tab"; any other site keeps the theme's external-link
icon and the hint "opens in a new tab". `OutboundLinkMark` is the same choice for an outline button (`ActionLink
isExternal`, the broadcast issue button): the icon before the text plus the `sr-only` hint. Both read the forge origin and
the two hints from `OutboundLinkProvider`, set once in `app/(app)/layout.tsx`, so no caller threads props. Every
hand-written `target="_blank"` anchor and the local `ExternalTextLink` are replaced. An e2e guard,
`expectOutboundLinks(page)`, checks every page the touched specs visit.

## Decisions (auto)
- No theme bump: 0.51.0 already ships `ExternalTextLink` and `GitHubIcon` (#1634); 0.52.0 adds nothing this item uses.
- The theme's look wins over the roadmap's layout line "mark before the text": `ExternalTextLink` draws the icon after
  the text, muted, like the BD-2 rows (SOFTURE packages first, one look for rows and text links). Buttons keep the
  icon before the text (the theme's `Button` icon slot), the mark replacing the external-link icon.
- The local `src/shell/external-text-link.tsx` is deleted; Grafana links move to the same theme look (icon after text).
- A small client context instead of threading the hint and origin through 15 call sites (four of them client
  components); the default without a provider treats only `github.com` as the forge.
- Host test, not a per-call flag: deploy links and inline markdown can lead to the forge or elsewhere.
- New message `forgeLink.newTabHint` for non-forge links.

## Phase 1: Shared outbound link
- Files: `src/shell/outbound-link.tsx`, `src/shell/external-text-link.tsx` (deleted), `app/(app)/layout.tsx`,
  `src/shell/action-link.tsx` and its two callers, `messages/en.ts`, `messages/pl.ts`, every file of the research table,
  `tests/shell/outbound-link.test.tsx`, a source test that no file under `src/` and `app/` writes `target="_blank"`
  outside `outbound-link.tsx`.
- Mode: TDD.
- Contract: `OutboundLink(props: Omit<ComponentProps<"a">, "target" | "rel"> & { href: string })`,
  `OutboundLinkMark({ href })`, `OutboundLinkProvider({ forgeWebUrl, forgeHint, newTabHint, children })`,
  `isForgeUrl(href, forgeWebUrl): boolean`.
- Done when: unit tests show a forge link with `target="_blank"`, `rel="noreferrer"`, the GitHub mark and the forge hint;
  a Grafana link with the external-link icon and no mark; inline markdown marks only forge links; `ActionLink
  isExternal` shows the mark; the source test fails on a new hand-written `target="_blank"`; gates green.

## Phase 2: e2e guard and evidence
- Files: `e2e/expect-outbound-links.ts`, the specs of Overview, Inbox, Broadcast, Board, Packages, Deploys, project page
  and error tab; specs whose link names change with the hint.
- Mode: test-after.
- Done when: on each of those pages every `a[target=_blank]` to the forge holds `[data-slot=github-icon]`, every other
  `a[target=_blank]` holds the external-link icon, and no same-tab link holds either; the mark is 14 px; touched specs
  green 3 runs in a row and the full suite green; screenshots at 390 and 1280, light and dark, looked at and stored.

## Decisions (auto, during implementation)
- `OUTBOUND_ANCHOR` lives in a plain module (`src/shell/outbound-anchor.ts`): a value exported from a client module
  reaches a server component only as a reference, so the spread set no `target` (found by the e2e guard).
- The fake forge links its runs, pull requests, checks and releases on its own origin (`FAKE_FORGE_ORIGIN`) instead of
  `forge.example.test`, and serves Grafana and npm on a second port (`FAKE_SERVICES_PORT`), as production serves them
  from other hosts; release reports link their runs on `https://github.com` (the report parser reads https links only).
- Exact link texts in specs gain the announced hint (`… (opens in a new tab)`).
- Theme gap filed: SOFTURE/AI#1664 (English-only external-link copy, link text ignores the line's colour).

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Shared outbound link

#### Automated
- [x] 1.1 Unit tests for the outbound link green (the source test red on master: 20 hand-written new-tab anchors), gates green (typecheck, lint, test 213 files, 1681/1681) — 667319b

### Phase 2: e2e guard and evidence

#### Automated
- [x] 2.1 Full suite 213/213 green (`npm run build && npx playwright test`, 4 workers, 6.7 min); the 15 touched specs green 3 runs in a row (72/72 twice more) — 669444f
- [x] 2.2 Screenshots at 1280 and 390 px, light and dark, looked at: project files `cockpit/evidence/forge-links-show-github-mark/` (40 files: Error tab, Production tab, Board send results, Answered earlier, Overview, Inbox, Board, Deploys, Monitoring, Broadcast) — 669444f
