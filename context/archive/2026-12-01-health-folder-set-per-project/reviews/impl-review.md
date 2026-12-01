# Implementation review: health-folder-set-per-project

Verdict: approve. Reviewed commit 2b4ebb1 against plan.md and change.md.

| # | Severity | Finding | Decision |
|---|---|---|---|
| 1 | Suggestion | Turning health off hides the chip only at the next scan (within 30 minutes); the Settings Source row says "Off" at once. | Accepted: the change says the setting wins "at the next scan". |
| 2 | Suggestion | A folder set by hand matches rules by their folder UID only; a Grafana before 11.4 that answers rules without a folder makes such a folder read `folder_empty`. Current Grafana names the folder. | Kept as is. |
| 3 | Suggestion | The Source row cannot tell whether an automatic read after turning health back on is still pending; it shows the last stored read. | Kept as is: the card's description says a change applies at the next scan. |

Checked: drift from the plan (none: migration 0019 with its rollback, settings module, resolver order set > file > name,
off reads absent with no call, scan passes the setting, admin action, Settings card, copy in both dictionaries,
README); tests named in change.md (migration on watched projects, resolver set/off/cleared, action non-admin/invalid
UID/valid, view of the field and the "set by hand" Source row, e2e set → next scan reads it, off → chip disappears, at
1280 and 390 px); unit 1355/1355, e2e of the touched specs 10/10; no write to Grafana; no real names; no non-English
text outside the dictionaries.

## Decisions (auto)
- All findings decided by the recommendation (autonomous mode).
