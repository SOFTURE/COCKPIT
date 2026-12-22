# Research: review-round-8

| # | Important finding | Where |
| --- | --- | --- |
| 1 | A project whose token expired or lost the repository reads as "no state yet", and its release and deploy facts are erased | `src/scan/scan-projects.ts` |
| 2 | A broadcast title over 72 characters loses its end, and the project never gets it | `src/forge/issues.ts` |

Minor, fixed here: a cancelled CI run hid a red one; update checks read as passed with a cancelled run; MCP named the wrong
permission for a refused dispatch; the answer to a handoff line asked for a checkbox it does not have; a cut title could end
in half a character; tests of the second page of issues and of a rate limit on them.

Minor, left: an item can be promoted after its whole roadmap was, and an empty roadmap over MCP; a broadcast interrupted
partway forgets the projects it had not reached; a finished step reads "Yes" in the CLI; MCP does not say a fire is retried
in the panel; two promotions at the same second from the panel and MCP; a doctor search cut short on a project without a
doctor stays "not read"; tests of Retry during a running fire, of an unrecorded Board send and of the time zone of
scheduled runs.
