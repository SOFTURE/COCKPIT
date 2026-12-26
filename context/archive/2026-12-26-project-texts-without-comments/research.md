# Research: project-texts-without-comments

- `@softure-ai/config`'s language check reads `<!-- language: xx -->…<!-- /language -->` around text in another language;
  projects put them into their roadmap's owner entries.
- `context_state.py` (`@softure-ai/skills`) copies those texts into `context/state.json` as they stand.
- `src/roadmap/parse-roadmap.ts` already left comments out of most texts of a roadmap file, but not out of its title, a
  row's status or an order whose label a comment precedes. Nothing did it for `context/state.json`.
- Every read of the state passes `parseProjectState` in the scan, which stores what it returns. The inbox reads the
  stored entries again through `getStoredEntries`.
- The inbox matches an answer to its entry by the text (`buildInbox`), and answers are read in one place
  (`toStoredAnswer`). Answers stored earlier can hold the markers.
