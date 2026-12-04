# Implementation review: forge-links-show-github-mark

Verdict: approve (auto).

- Plan drift: none beyond the recorded decisions. `OutboundLink` (`src/shell/outbound-link.tsx`) wraps the theme's
  `ExternalTextLink` and picks `GitHubIcon` or the external-link icon by host; `OutboundLinkMark` does the same for the
  two link buttons (`ActionLink isExternal`, the broadcast issue button). The local `ExternalTextLink` is deleted; no
  vendored SVG, no CSS override.
- Correctness: the forge is `github.com` or the configured forge's web origin (`getForgeWebUrl(FORGE_API_URL)`), so a
  GitHub Enterprise server is recognised; a deploy link to a hosting platform and Grafana keep the external-link icon.
  Links keep the colour of their line (`text-inherit`), so a red CI result stays red.
- Finding (warning, fixed): the anchor constant exported from the client module was a reference on the server: the
  repository button lost `target`. Moved to `outbound-anchor.ts`; the e2e guard caught it.
- Finding (suggestion, accepted): links in `aria-label`-named controls (compact sent issue, routine session) keep their
  label; the hint is announced only where the name comes from the text.
- Tests: unit `tests/shell/outbound-link.test.tsx` (11: host rule, forge and web links, Polish hints, button mark,
  inline markdown, the source ban on hand-written new-tab anchors); updated markup tests (overview, broadcast row,
  packages, repair form). e2e guard `expectOutboundLinks` runs in every `expectListEntryRows` call and explicitly on
  Overview, Error tab, project page, Board, Packages, Production, Monitoring, Health, Broadcast and Inbox answers.
- Evidence looked at: the forge links show the mark after their text in 14 px, the site and deployment links keep the
  external-link icon, the repository button shows the mark before its text, light and dark, 390 and 1280.
