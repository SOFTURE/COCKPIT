# Research: inbox-release-status

- `context_state.py` (@softure-ai/skills 0.49.0) derives one `word` entry per roadmap, `release: <IDs> merged and waiting
  for a release`, source `<roadmap>#At a glance`, with the oldest row's date as `since`. `active_roadmap.items` leaves out
  `done_code` rows, so that text is today the only place the state names the rows that wait for a release.
- After the deploy's checks pass, `wt-roadmap.py released <tag>` settles those rows and the word disappears.
- `buildInbox` feeds the inbox, the project page, the sidebar count, MCP and the CLI; `answerEntry` reads the stored
  entries itself; the overview counts `owner_queue` on its own; `summarizeRoadmaps` counts it per roadmap.
- An answer is one row per entry (unique on project, entry id and text). No constraint stops several rows naming one issue.
- WORKFLOW §8.6 names one entry per marker line. An issue can carry one marker line per entry.
- What is deployed: the forge facts hold the newest release with `publishedAt`; the deploy adapter holds the version in
  production. A state written before the release was published names only rows that release carries (the rule the drift
  check already uses).
- The form of the new format is not settled in SOFTURE/SKILLS#137; its examples are a trailing list of items and an
  `after release` mark.
