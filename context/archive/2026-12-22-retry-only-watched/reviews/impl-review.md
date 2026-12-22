# Implementation review: retry-only-watched

- Both retry rules refuse before any forge or routine call; the failed send and the fire stay as they were. The panel's
  action and the MCP tool go through the same rule, so neither can pass it by.
- A failed read of the watched list now fails the retry instead of going on without it.
- Progress is honest: 11 of the changed or new unit tests failed on master's source, all pass here.
- Known and accepted: a project removed between the check and the forge call still gets that one issue.
- The tool descriptions have a 500-character limit (`mcp-access`); both were shortened to fit, no fact lost that the
  answer or the refusals do not give.

Verdict: approved, no open finding.
