# Implementation review: broadcast-retry-by-sender

Verdict: approve (auto).

- Plan drift: none; the files are the ones the plan lists, plus the MCP tool description (en, pl) naming the rule.
- Correctness: the rule runs after the broadcast is read and before the send is looked up or the forge is called, so
  a refused retry writes nothing. A missing account over MCP is refused; a storage failure reading roles is
  `broadcast.storage_failed`.
- Tests: rule table (issue and workflow, sender, teammate, admin); core retry refused for a teammate and allowed for
  the sender and an admin; workflow retry refused for its non-admin sender; MCP teammate refused and admin allowed;
  row markup hides Retry send.
