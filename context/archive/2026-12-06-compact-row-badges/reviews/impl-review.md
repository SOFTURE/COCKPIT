# Implementation review: compact-row-badges

Verdict: approve (auto).

- Plan drift: the one-line e2e check covers the healthy row only; rows with four attention badges and a drift chip may
  still wrap at 1280 px, which is intended (attention states are never hidden).
- Accessibility: the folded states stay in the DOM as `sr-only` text inside the summary, with hint and `data-*`.
- The opened row's details table is unchanged and still names every state in full.
- Copy goes through the message layer (`compactBadges`), English and Polish.
- No other screen shows a badge cluster today; a rollout elsewhere would be its own roadmap item.
