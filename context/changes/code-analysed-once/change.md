---
change_id: code-analysed-once
title: "The code is analysed once"
status: new
roadmap_item: CU-3
branch: null
created: 2027-01-02
updated: 2027-01-02
---

## Intent
CodeQL runs once per change, for security, over the code this repository owns: TypeScript and the workflows.

## Context
From `context/foundation/roadmap.md`:

> ### CU-3: The code is analysed once
> - **Change ID:** `code-analysed-once`
> - **Status:** ready
> - **Outcome:** CodeQL runs once per change, for security, over the code this repository owns: TypeScript and the workflows
> - **Prerequisites:** —
> - **Touches (estimate):** repository settings only (code quality, code scanning default setup); no file
> - **Size:** S
> - **Input:** context/changes/code-analysed-once/change.md
> - **Unknowns:** whether the owner uses the code quality findings (owner: owner; blocks: no, the step asks for it)
> - **Risk:** losing a security check. Must not be lost: the CodeQL security analysis of TypeScript and of the workflows, on every pull request, on master and weekly. Python is only in the installed skills, which their own repository owns
> - **Baseline:** 57 minutes a week of code quality analysis and 26 of Python. Estimated saving: **about 83 minutes a week**; not measured again (#436), the limit follows the estimate
> - **PRD refs:** F-1

The default setup lists actions, javascript-typescript and python, weekly. `git ls-files "*.py"` lists only files under
`.claude/skills/`. Steps when it starts: turn off code quality in the repository settings, and remove Python from the
code scanning default setup.

Measurement: `context/archive/2027-01-02-ci-usage-measured-weekly/research.md`.

## Constraints
- Settings only; the security analysis of TypeScript and the workflows stays as it is.
- No release, no deploy; tests before a merge, the gate before a deploy and the security scans stay (the owner, SOFTURE/COCKPIT#429).

## Notes
- It is the roadmap's last item. When it is done: lower `ciUsage.monthMinutes` from 3700 to 2800 (an estimated 437 job
  minutes a week, the same headroom) and archive the roadmap right after, without a new measurement (SOFTURE/COCKPIT#436).
- Started by the owner's cockpit issue SOFTURE/COCKPIT#429 (2027-01-02), which promoted the roadmap.
