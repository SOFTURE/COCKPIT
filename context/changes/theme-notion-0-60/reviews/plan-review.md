# Plan review: theme-notion-0-60

Verdict: approved, no findings.

- 0.60.0 changes only `RouteLoading`, `LaunchScreen`, `TopLoadingBar` and their shared `StreamedScript` (a new
  optional `nonce` prop); COCKPIT renders none of them (grep over `*.ts`/`*.tsx`), so no app code should move.
- The CSS the app imports from the theme is byte-identical between 0.59.0 and 0.60.0, so a visual change could only
  come from component JavaScript; the before/after evidence capture covers the screens the e2e already photographs.
- Dependencies and peer dependencies are unchanged, so no other package moves in the lockfile.
- The open theme follow-ups (TabBar reloads, sticky dialog header, DetailRow tone, header-actions slot) are not in the
  0.60.0 changelog; nothing to adopt here.
