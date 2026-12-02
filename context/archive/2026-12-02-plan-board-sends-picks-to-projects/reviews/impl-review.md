# Implementation review: plan-board-sends-picks-to-projects

Verdict: approve (auto).

- Drift from plan: none in scope. The button sits at the top of Next's body (full width), not in the card header:
  a board column at 1280 px is too narrow for the title, the count and a button on one line.
- Correctness: every pick goes through `promoteAndWake` (the roadmap page's path: roadmap read now, open marker
  returned as already sent, label check, issue, routines fired for a new issue); the picks go one after another; a
  sent or already-sent pick is recorded in the stored issues (`addStoredIssue`, once per number) and its pick deleted,
  so the board shows it in Sent before the next scan; a failed pick stays with the roadmap page's words and a Retry.
  The action starts with `requireUser`, validates its input with zod (1 to 100 picks) and resolves each repository
  from the watched list.
- Finding (warning, fixed): a lost answer (network, server error) left the dialog in "Sending…"; the dialog now treats
  it as nothing sent and lets the owner send again.
- Finding (warning, filed): the theme's `AlertDialogContent` has no scrolling body; the list scrolls in its own
  container here, SOFTURE/AI#1628.
- Finding (suggestion, accepted as is): a scan that read the issues just before a send and writes just after can hide
  the recorded issue until the next scan; a second send then answers "already sent" (the marker), so nothing doubles.
- Tests: unit (three picks in two projects, only the given picks cleared, already sent, forge failure in the middle,
  label missing, item no longer open, no picks; stored issue appended once, no read), view (button in Next only, off
  when empty, above the list), e2e (send, results, issues with the marker, routines fired, Retry, Sent with issue
  links, already sent with no second issue, 390 px tab and dialog, light and dark).
- Security: the only write to a watched repository is the cockpit issue (AGENTS.md); no secrets logged (codes only).
