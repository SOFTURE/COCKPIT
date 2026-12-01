---
change_id: entry-dialog-header-footer
title: "The owner entry dialog has a fixed header and footer and a body that reads as steps"
status: archived
roadmap_item: null
branch: claude/project-thread-3kybo2
created: 2026-12-01
updated: 2026-12-01
archived_at: 2026-12-01
---

## Intent
The owner opens an entry (inbox or a project's Waiting tab) and reads it at a glance: a header that stays put with the
item ID, the kind, the project, a short title and the close button; a body with clear sections where the entry's steps
are a numbered list, its references sit apart and the generic notes are quiet; a footer that stays put with the answer
buttons (Done or Yes, No, Later) and the note that the answer becomes a cockpit issue.

## Context
The owner, 2026-12-01 (follow-up to readable-inbox, released in v2026.12.01): the VC-17 secret entry is still
unreadable: a title cut mid-sentence ("Owner step: reviewer account for the directory: upload…"), one long paragraph of
five actions, the generic notes as loud as the entry, and the answer buttons at the end of the scroll. They asked for a
header and a footer and a refactored body, built as a shared component (UI fixes are standards).
The projects' own text stays the source until SOFTURE/SKILLS#118 and #119 give entries a title, steps, a reason and
per-answer outcomes; regenerating the queues after that release is the projects' work (reported, not done here).
The theme has `DialogFooter sticky` but no sticky header: SOFTURE/AI#1576.

## Constraints
- Owns: `src/shell/details-dialog.tsx` (new), `src/inbox/{entry-summary.ts,inbox-entry-dialog.tsx,inbox-row.tsx}`,
  `messages/{en,pl}.ts` (inbox dialog keys), `tests/inbox/**`, `tests/shell/**` for the new component,
  `e2e/{inbox,polish}.spec.ts`, `e2e/open-entry.ts`.
- Layout: dialog `size="form"` (max-w-2xl, scrolls inside). Header (sticky top, border-b): a facts line (ID in bold,
  kind badge, project), the short title (h2, up to two lines), the kind's one-line meaning. Body: "What to do" (numbered
  steps when the text is a list of actions, else the paragraph; references as their own muted line; the secret hint as
  a callout; the original entry text in a collapsed disclosure with the "project's own words" note), "Where it comes
  from" (definition list), "What your answer does" (definition list: answer name, its outcome). Footer (sticky bottom,
  border-t): the answer form and the cockpit-issue note; an answered entry shows its state and issue there.
- Summary: a leading category label ("Owner step:", "Owner check:", "Owner decision:") is not the title; the item named
  again at the end is dropped even before a full stop; a trailing parenthesis that cites a path is a reference; steps
  come from `;` and from a comma list (two or more top-level commas), outside code spans and parentheses.
- Tests: summary fixtures (the VC-17 text, label prefix, steps from `;` and from a comma list, a single comma kept as
  prose, reference, item before a full stop); the dialog's markup (header, body, footer slots); e2e: header and footer
  visible after scrolling the body at 390 px, answering from the footer, Polish headings; screenshots 1280/390
  light/dark.

## Notes
- Research skipped as a separate investigation: the code was read for readable-inbox the same day; research.md records
  the facts this change relies on.

## Done
- Merged with all CI jobs green; the next release carries it (release.owner: true).
- Follow-ups outside COCKPIT: SOFTURE/SKILLS#119 (steps, reason, per-answer outcomes, refs, sweep of open entries),
  SOFTURE/AI#1576 (theme `DialogHeader sticky`). Once SKILLS ships them, COCKPIT reads the new `owner_queue` fields
  in its own change.
