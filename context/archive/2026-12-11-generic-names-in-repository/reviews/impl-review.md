# Implementation review: generic-names-in-repository

Verdict: approved (auto).

## Checked
- Drift from plan: none. Seven lines replaced (the six of #320 plus one list of service namespaces), one new
  test file.
- The guard prints `file:line` only, never the matched token, so a CI log does not carry a real name.
- The guard reads every tracked text file (binary files by NUL byte, `package-lock.json` skipped) in about 3 s;
  it has a 30 s timeout of its own.
- Archived artifacts keep their meaning: only the names changed.

## Findings
1. Suggestion: a new real name has to be added to the digest list by hand. Accepted as is: the list is the
   project's own runtime knowledge, and `printf '%s' name | sha256sum` is the one-step way to add one (noted in
   the test's comment).
