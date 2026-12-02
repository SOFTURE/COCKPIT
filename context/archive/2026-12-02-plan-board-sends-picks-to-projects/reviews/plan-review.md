# Plan review: plan-board-sends-picks-to-projects

Verdict: approve (auto).

- Scope matches `change.md` and the board spec: one button in Next, a confirm dialog listing the picks by project,
  each item through `promoteAndWake` one after another, a result per item with Retry on failure, sent items leave
  Next for Sent, failed ones stay, the button off when Next is empty.
- Finding (critical, accepted): without recording the new issue the board reads only the scan's stored issues, so a
  sent item (its pick cleared) would fall back to Backlog for up to 30 minutes. The plan records the issue in the
  stored read.
- Finding (warning, accepted): the page's revalidation remounts the keyed Next list; the dialog lives outside it with
  its own snapshot.
- Finding (suggestion, accepted): reuse the roadmap page's error words (`roadmapView.promote.errors`) so a failure
  reads the same everywhere; no copy of the promote rules (one function, `promoteAndWake`).
- Finding (suggestion, accepted): "send again on a re-picked item" is tested where it can really happen: an item
  promoted on its roadmap page while picked (the board's stored issues do not know yet) answers "already sent" and
  creates nothing.
- Test gaps checked: empty Next (button off), filter (only shown picks sent), failure keeps the pick, label missing,
  forge failure in the middle, already open.
