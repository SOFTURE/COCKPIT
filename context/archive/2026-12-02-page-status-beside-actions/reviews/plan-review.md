# Plan review: page-status-beside-actions

Verdict: approve (auto).

- Scope matches `change.md`: one shared slot, one page; the other scan lines are named as separate items.
- Backward compatibility: pages without `status` keep the theme header's markup unchanged (tested).
- Accessibility: the status is plain text and the existing badge; reading order stays actions, then status.
- Phone: the status wraps under the buttons and stays on the right; the e2e checks no sideways scroll at 390 px.
- Finding (suggestion, accepted): measure the badge against the History button, not the whole row, so a wrapped
  status on a narrow width is not mistaken for a failure at 1280 px.
