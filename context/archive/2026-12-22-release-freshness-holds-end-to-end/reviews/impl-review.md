# Implementation review: release-freshness-holds-end-to-end

- The diff matches the plan: tests, e2e and the dry run only. The matrix found no defect, so no product code changed.
- The matrix (12 cases) fails when the rule asks for more than the threshold instead of at least, when automation
  commits count, and when an unread comparison counts as zero.
- F1 (warning, fixed): the first auto-deploy fixture had a deployment status without any address, which the read refuses
  on purpose (`deployments_invalid`). The fixture now names the platform's page, as a real status does.
- F2 (warning, avoided): `scanUntilSettled` accepts any check time, and the seeded projects already have one. The spec
  waits for a check later than the seeded day, so it never reads the pages before the scan.
- F3 (note, accepted): in the cloud session the helper image was built with the session's proxy certificate before the
  dry run, so the build by `deploy.sh` itself is proven by the CI job `deploy-dry-run`.
- F4 (note, open gap): `deploy.sh deploy` runs only on the server. It pulls a published image and rewrites the crontab,
  so the backup, the schema guard and the hand-off to the shipped script have no run in CI.
- Runs: new spec green five times in a row; full e2e 234 passed; unit 2160 passed; dry run ok.

Verdict: approved, no open finding for this change.
