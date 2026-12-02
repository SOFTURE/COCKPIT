# Research: doctor-codes-from-job-log

## How it works today
- `src/scan/forge-facts.ts` calls `readDoctor` once per project and scan. `readDoctor`
  (`src/doctor/read-doctor.ts`) reads `commits/<branch>/check-runs?check_name=context-doctor`; a failing run's codes
  come from its `context-doctor failure codes` annotation (`parseFailureCodes`).
- On an access failure of the checks API it falls back to `readFromJobs`: the jobs of up to three workflow runs at
  the head (`getRunJobs`, Actions: read) and returns `toDoctorResult(job, null)`: a failing doctor without codes.
- The codes reach the overview badge (`describe-overview-row.ts`: "Doctor: N failures" with the codes as title), the
  overview facts (`build-overview.ts`) and the MCP answers. `codes: null` already renders as a failing doctor
  without a count.
- The project history's doctor tab (`src/project-page/history/read-history.ts`) reads annotations for findings with
  files; it is out of scope (the log line has no files).

## The log line
- `@softure-ai/skills` 0.43.0 `doctor.py` `report_to_ci` prints, in GitHub Actions, `::error title=...::<list>` and
  then the plain line `context-doctor failure codes: <code> (<count>), ...`. In the raw job log each line carries a
  timestamp prefix (`2026-12-02T07:00:00.1234567Z context-doctor failure codes: ...`). The `::error` line does not
  match `failure codes: ` (the title is followed by `::`). The skills' `portfolio.py` takes the last matching line.
- `GET /repos/{o}/{r}/actions/jobs/{job_id}/logs` needs Actions: read and answers 302 to a short-lived signed URL on
  another host (plain text).

## Forge client
- `ForgeClient` (`src/forge/client.ts`) only reads JSON (`requestJson`, redirects refused). `@softure-ai/core`
  0.2.11 has `requestText` with `followRedirects` and `maxBytes`. Its doc warns that headers go where the redirect
  points; Node 22's fetch (undici) drops `Authorization` on a cross-origin redirect, as the Fetch standard requires
  (checked here: a 302 from 127.0.0.1:4011 to :4012 arrived with no `authorization` header). So the token stays on
  the API host.
- `src/forge/token-router.ts` wraps every client method per repository (`onRepository`); a new method needs the same
  routing. Test fakes that implement `ForgeClient` in full must add it.
- e2e: `e2e/fake-forge.ts` serves `xi-app` with refused check runs and a passing doctor job; no logs route yet.

## Risks
- A log can be large: cap the read (the doctor job's log is a few KB; cap at 5 MB, larger counts as no codes).
- A refused or missing log keeps `codes: null` (today's behaviour); a rate limit stops the scan read as elsewhere.
