# Implementation review: scan-reads-release-freshness

- F1 (warning, fixed): the first version cost a deployed app one more request per scan. The compose file at the
  release is no longer read when the comparison shows it did not change, so the cost is what it was.
- F2 (warning, fixed): the e2e's fake forge listed releases but answered 404 for the latest one, which GitHub never does;
  the Deploys page then showed "No release yet". The fake forge now derives the latest release from its list.
- F3 (note, accepted): the budget test covers the usual projects. A deployed app without an alert rules file costs 18
  requests (18 before too), since the health adapter looks in three places; 30 of those alone would use 21.6% of the
  hourly limit. The watched list is far from it.
- F4 (note, accepted): deploy runs that cannot be read still make the whole deploy value unknown, as before, so such a
  project has no freshness.
- Every new read is a GET through the existing client; `no-other-writes` stays green. No permission added.
- The stored value of the previous version still parses, with no freshness until the next scan.

Verdict: approved, no open finding.
