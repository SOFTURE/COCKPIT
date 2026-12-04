# Plan review: forge-links-show-github-mark

Verdict: approve (auto).

- Scope matches `change.md`: one shared link app-wide, forge links take the mark, other sites keep the external icon,
  in-app links untouched; no local icon, no vendored SVG.
- Finding (warning, accepted): the roadmap's layout spec puts the mark before the text, the theme draws it after;
  recorded as a decision (SOFTURE packages first, same look as BD-2 rows). Not a theme gap: the theme's look is
  deliberate.
- Finding (warning, accepted): a context-reading link must be a client component; it renders static markup in server
  trees and in `renderToStaticMarkup` tests, with a safe default without the provider.
- Finding (warning, accepted): adding the hint changes accessible names; specs that match names exactly must be found
  by running the suite, not guessed (Phase 2).
- Finding (suggestion, accepted): a source test bans hand-written `target="_blank"` so a new forge link fails CI even
  on a page no e2e spec visits.
- Test gaps checked: deploy run vs platform deployment, compact sent link on a phone (aria-label keeps the name),
  inline markdown with a non-forge link, links in a wrapped detail line.
