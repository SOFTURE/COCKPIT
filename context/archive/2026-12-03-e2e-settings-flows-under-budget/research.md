# Research: e2e-settings-flows-under-budget

## Where the time goes
Measured with per-step laps and request timings inside the failing test (temporary instrumentation, not committed),
full suite, `--workers=4`, on a 4-core container:

| Step | Lap (ms) |
|---|---|
| sign in | 2268 |
| add group 1 | 3449 |
| add group 2 | 4148 |
| watch 3 repositories | 4754 / 5673 / 6681 |
| reload | 7373 |
| counts after reload | 7964 |
| duplicate name | 8820 |

Server side, every step is quick: the sign-in POST answers in 890 ms (time to first byte), each Settings action in
57 to 120 ms (body 120 to 127 kB of RSC: the whole layout, with the sidebar's and the watched list's ~80 projects of
the shared e2e database), the reload's document in 232 ms. The rest of each lap is the browser applying that render
and hydrating the page. No single app step is slow; the test chains seven full-layout renders.

With the same suite squeezed onto two cores (`taskset -c 0,1`) every step stretched about four times (sign in 9.4 s,
first group 8.6 s, second 10.1 s) and 18 tests across the suite timed out: a saturation check, not a criterion (the
earlier audit found the same for 6 workers on 4 cores).

Locally under four workers the test took 13.4 s; in CI it took 10.1 s with one worker and more than 34 s under four:
CI's four-worker load stretches it by more than three times, so a test has to stay well under 10 s on one CI worker.

## Other tests at risk
From the same CI run, tests without an extended timeout (no `scanUntilSettled`, no `setTimeout`) over 80 % of the
budget under load, all chains of Settings actions and page loads:
- `project-settings.spec.ts:75` (29.3 s): watch, two groups, tab order, options, evidence, a pick, reload, Settings.
- `routines.spec.ts:61` (27.7 s): watch two repositories, add a routine, Test from the row menu.
- `grouped-broadcast-picker.spec.ts:88` (24.6 s): two groups, four repositories, the picker checks, a send.

## Precedent
CT-35 (PR #151) and PR #252 split the same kind of flow into serial steps that each sign in; the spec headers record
them. Specs are already `mode: "serial"` and share their data through the shared database.
