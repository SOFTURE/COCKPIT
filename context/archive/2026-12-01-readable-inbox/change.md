---
change_id: readable-inbox
title: "An inbox entry is a compact row that opens its details and the answer in a dialog"
status: archived
roadmap_item: null
branch: claude/project-thread-nfu02z
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
The owner can tell from the inbox what each entry asks without reading a paragraph: a row shows the item and a short
title, then one line with the project, the kind, the day it was added with its age, and the source file. Clicking the
row opens a dialog with the whole entry, where it comes from (project, roadmap title, file and section, the roadmap it
was carried over from, the day added), what each answer leads to, and the answer buttons. The same shared row serves
the inbox and the project page's Waiting tab.

## Context
The owner, 2026-12-01: the inbox rows are English paragraphs copied from the project (`CT-10: before the release that
carries CT-10, set the secret …`) with the answer buttons beside them, without context; they want a compact row
(project, Decision, when it was added, which roadmap, ID and a short title) and a popup with the full details in
Polish where they decide.

Where the text comes from: each project's `context/state.json` `owner_queue[].text`, written by `context_state.py` of
`@softure-ai/skills` from the checkbox line of a roadmap's `## Owner decisions and checks` (or a handoff, or a package
update), in the project's artifact language. The contract has no title, no "why" and no chat-language text
(`additionalProperties: false`). Filed as SOFTURE/SKILLS#118: a short title, `what`/`why`/`origin` in `chatLanguage`.
Until it ships, COCKPIT derives the title from the text and explains in its own (Polish) words what the kind means and
what each answer does; the entry's own words are shown as the project wrote them, and the dialog says so.

## Constraints
- Owns: `src/inbox/{entry-summary.ts,inbox-entry-dialog.tsx,inbox-row.tsx,build-inbox.ts}`, `app/(app)/inbox/page.tsx`,
  `app/(app)/projects/[owner]/[name]/page.tsx`, `src/project-page/project-page-sections.tsx`, `messages/{en,pl}.ts`,
  `tests/inbox/**`, `e2e/**` that answer entries.
- Layout: row = title line (`<ID> · <short title>`, up to two lines, the button that opens the dialog), one muted facts
  line (project link outside a project tab, kind badge, "added <day> (<age>)", "from <file>" with the roadmap title in
  its tooltip), answer facts once answered; right column: the answer state badge, then "Details and answer" (open and
  put-off entries) or Retry. Dialog (theme `Dialog`, wide): title `<ID> · <short title>`, kind badge and its meaning;
  sections "What to do" (whole text without the ID prefix and the carried-over tail, plus the note that the project
  writes it in its own words; the secret hint for a secret), "Where it comes from" (a definition list), "What your
  answer does" (yes or done, no, later, and the issue it becomes) with the answer form; an answered entry shows its
  state and issue instead.
- Tests: the summary on fixtures (prefix, qualifier, code span with a comma, too-short clause, another item's prefix,
  empty rest, carried-over tail); `buildInbox` names the active and a queued roadmap and null for other files; the row
  markup (title button and label, facts line, no answer buttons on the row, no details button once answered); e2e:
  answering from the dialog in the inbox, the project page, routine steps, a teammate's answer, the row facts; the
  secret hint in the dialog; Polish headings in the dialog; touch targets at 390 px; screenshots at 1280 and 390 px,
  light and dark.

## Notes
- Research and the plan were written after a first spike of the code in this branch (the spike kept); recorded here
  rather than reordered.

## Done
- Merged with all CI jobs green; the release carries it (release.owner: true).
