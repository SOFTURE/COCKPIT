# Implementation review: health-finds-grafana-folder-by-name

Verdict: approve. Reviewed commit 28f65e7 against plan.md and change.md.

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Suggestion | Every watched project without a rules file now costs three forge contents reads and one Grafana call per scan. With 12 projects that is 36 reads per 30 minutes, far below the forge limits; a tree listing would save calls but adds a second code path. | Kept as is. |
| 2 | Suggestion | The alert link is stored with the read, so changing `GRAFANA_URL` shows the old link until the next scan (30 min). | Accepted: the app container needs no `GRAFANA_URL`. |
| 3 | Suggestion | `getAlertsUrl` drops double quotes from a folder title before quoting it; Grafana's search cannot match such a title exactly anyway. | Kept as is. |

Checked: drift from the plan (none: resolver, source, view, copy in both dictionaries, README); tests named in
change.md (each known path, first wins, invalid file without fallback, folder by name, neither, kebab case, every rule
counts, firing titles, `rules_not_applied`, unreachable stop, stored value with its source, Source row and link, e2e
with a file at `grafana/alert-rules.json` and a project without a file); no write to Grafana; no real names; no
non-English text outside the dictionaries.

## Decisions (auto)
- All findings decided by the recommendation (autonomous mode).
