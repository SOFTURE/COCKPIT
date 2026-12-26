# Implementation review: orange-app-icon

- Drift from the plan: none.
- Only the two icon files read the new colours; the screens keep the theme's.
- `/icon` and `/apple-icon` keep their paths, type and sizes, so the guard, the deploy verify and the edge need no change.
- Not verified: a real iPhone in dark mode. That a dark ground with a coloured glyph keeps its colour there rests on the
  reports in `research.md`.

Verdict: approved.
