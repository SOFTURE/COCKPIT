# Plan review: skills-bump-skips-browser-tests

- "Only documents" was not true while Tailwind read them: the stylesheet is fixed first, in the same change. Accepted,
  tested.
- A manifest may name another source under the skills' name (a git address, an alias, another host): only a plain version
  from npm's registry passes. Accepted, tested.
- A skills bump that also edits a workflow step must run in full: the files are compared with only the version taken out.
  Accepted, tested.
- The merge of such a pull request would lose CU-1's saving: its two skipped jobs are optional there. Accepted, tested.

Verdict: ready.
