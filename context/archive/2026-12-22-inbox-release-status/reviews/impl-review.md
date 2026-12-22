# Implementation review: inbox-release-status

Reviewed by the session that wrote the change, against the plan, the diff and the built app's screens.

| # | Finding | Severity | Decision |
| --- | --- | --- | --- |
| 1 | The "To release" badge folded away under "OK: N" in the project list, so nobody would see it | important | fixed: a line on the row, checked visible in e2e |
| 2 | The drift check read the release text on its own and would miss a state that lists the rows instead | minor | fixed: shares `getAwaitingRelease` |
| 3 | After a request that died, only the answered entry was taken over, its siblings stayed claimed | important | fixed, tested |
| 4 | A step of a `blocked` item could wait for itself | important | fixed: a blocked item never holds a step back, tested |
| 5 | A step whose item the state no longer names, merged but without a release text, shows early | minor | kept: the hold needs evidence |
| 6 | SOFTURE/SKILLS#137 has not fixed its format; a new `schema_version` or entry kind would still read as an invalid state | minor | kept: the contract is not known yet |

Verdict: approved.
