---
change_id: project-texts-without-comments
title: "No screen shows the HTML comments of a project's own texts"
status: archived
roadmap_item: null
branch: claude/project-thread-jbbqb0
created: 2026-12-26
updated: 2026-12-26
archived_at: 2026-12-26
---

## Intent
A text COCKPIT shows from a watched project never carries the project's HTML comments, such as the
`<!-- language: pl -->` and `<!-- /language -->` markers of the SOFTURE language check.

## Context
The owner saw both markers as text under "Why it matters" of an inbox entry.

## Constraints
- An answer already given must keep its entry: entries and answers are matched by the entry's text.
- No release and no deploy: the fix waits for the owner's word.

## Notes
- Frame skipped: the owner reported what is wrong, and the cause is confirmed in the code.
- Archived 2026-12-26: comments are left out where COCKPIT reads a project's texts, not on each screen.

## Decisions (auto)
- The texts are cleaned where they are read, so the inbox, the plan, the roadmaps, the MCP tools, the CLI and the issues
  COCKPIT writes all get them clean, plain-text places included.
- A comment quoted in a code span stays: there it is the text.
- A text that is nothing but a comment stays as it is, so no entry is blank.

## Done
No text from a project's state or roadmap shows its HTML comments. It reaches production with the next release, on the
owner's word. No owner step.
