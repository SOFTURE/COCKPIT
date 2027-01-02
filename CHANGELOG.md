# Changelog

Releases are cut by the `release` workflow as date tags (`vYYYY.MM.DD`); each GitHub Release carries its generated
notes. This file lists what each version of the app brings.

## Unreleased

- **What CI costs (#437):** Projects shows this month's GitHub Actions minutes and cost of all watched projects against a
  budget (50 USD by default), the month at this pace, and the most expensive projects and workflows. A notice tells once as the
  cost passes each fifth of the budget; nothing is ever stopped. `get_overview` answers the same. With an Ubicloud API token the
  cost comes from its invoice, otherwise it is an estimate.
- **An empty roadmap is no read error (#414):** a roadmap whose table has no rows opens as one without items, and the
  number beside its owner steps counts the done ones too.
- **Lighter pages (SOFTURE/AI#2123):** a page loads only the theme components it uses, not all of them.
- **One Back after the phone menu (SOFTURE/AI#2075):** pressing the page already shown closes the menu, and one Back then
  leaves the page instead of two.
- **Cheaper health checks:** the containers are checked every 2 s while they start and every 30 s afterwards. It needs
  Docker Engine 25; an older engine only makes a deploy wait longer.
- **An orange app icon (#403):** the tab icon is a white gauge on orange and the home screen icon an orange gauge on a dark
  ground, so it keeps its colour when iOS shows dark icons. A phone keeps the old icon until the app is removed from the
  home screen and added again.
- **Projects on `@softure-ai/skills` 0.50.0 stay readable:** `context/state.json` schema version 5 is read as well.
- **The inbox lists only what you can act on (#370):** work merged and waiting for a release is a line on the project
  ("17 changes wait for a release for 3 days"), never an entry to answer. Steps with the same content in one project are
  one entry with its items, and one answer (one issue) settles them all. A step for after a release shows once the
  release with its item is deployed.
- **Security and correctness review (#366):** stricter checks when a broadcast is sent again, a removed teammate's
  scheduled tasks are paused, text from watched repositories is bounded and defused before it is parsed or quoted, one
  project's unusual data no longer stops the scan of the others, and Packages no longer says "all current" for
  versions it could not read. `create-account` creates teammates again, and `npm run worker` starts outside the image.
- **Answers:** an owner step or a release word its project keeps after a Later can be answered again; what an answer leaves
  for the owner shows as a new entry.
- **Screens:** the Board shows new card data after Refresh, the context drift flags show, a pull request from a fork no
  longer counts as the main branch's CI, and a site with many preview deployments keeps its place on Deploys.
- **Retry only for watched projects:** a broadcast's failed send, or an issue's routine fire, in a project that left the
  watched list is no longer retried, from the panel or over MCP; its row says why. Watching it again brings Retry back.
- **Release freshness (RF-1):** each scan also keeps a project's last release, its last production deploy and what is merged
  but not released: pull requests, roadmap items and bumped `@softure-ai/*` packages. Deploys
  no longer counts roadmap bookkeeping among the merged changes, and never takes a prerelease for the last release.
- **Worth releasing (RF-2):** each project knows whether a release is due: `RELEASE_DUE_DAYS` (7 by default) passed since the
  last one and changes wait, with the reasons (security fixes, bumped SOFTURE packages).
- **Released from its own workflow file (#385):** a project a workflow other than `deploy.yml` deploys is no longer taken for
  auto-deployed: it becomes due for a release like any other, and Deploys names its release instead of a hosting platform.
- **What to release (RF-3):** Projects says how many changes wait for a release and for how long, from the forge instead of
  the project's own state, marks the ones worth releasing and lists them under **To release** (`/projects?view=release`).
  An opened row adds the last deploy, what is not released yet and why a release is worth it. `get_overview`,
  `get_project` and `cockpit` give the same values (`release.lastDeployAt`, `unreleased`, `autoDeploy`, `releaseDue`,
  `releaseDueReasons`); Deploys counts the same changes.
- **Assistants and the terminal:** broadcasts say how a workflow's run ended; `cockpit inbox` reads put-off entries.
- **`MCP_ALLOW_WRITES`:** any value other than empty, `1`, `true`, `on` or `yes` now turns writing off.
- **The phone menu closes on a choice (#399):** a page chosen in the menu shows at once instead of staying under the
  open sheet, and one Back returns to the page before.

## 0.7.1

- **The CLI is published without a token:** `publish-cli` publishes `@softure-ai/cockpit` through npm trusted
  publishing (GitHub Actions OIDC, with provenance) and no longer reads an npm token. The command itself is
  unchanged.

## 0.7.0

The terminal: COCKPIT's views from a shell, installable from npm.

- **COCKPIT sends no mail:** the daily digest, its unsubscribe page and one-click route, and mailed team invitations
  are removed, together with `@softure-ai/mailing` and every mail setting (`RESEND_API_KEY`, `MAIL_FROM`,
  `MAILING_UNSUBSCRIBE_SECRET(_PREVIOUS)`, `SOFTURE_EMAIL_KEY_SECRET`, `DIGEST_RECIPIENTS`, `DIGEST_AT`). Settings →
  Team lists and removes members; the operator adds a teammate with `create-account`. Migration `projects/0020` drops
  the `digest` and `mailing` schemas. The deploy verify reads `/icon` instead of `/unsubscribe`.
- **Sites a hosting platform deploys show their deploys:** a project without `.github/workflows/deploy.yml` whose
  hosting platform records deployments on the forge (a platform's git integration) now shows on the Deploys page
  and its Production tab: the platform's name, the commit of the newest successful production deployment as the
  version in production with a link to the site, and the newest production deployment's result with a link to it on
  the platform. Previews are ignored. The forge tokens need `Deployments: read`; without it such a project shows
  nothing, as before.
- **A readable inbox:** an entry is a compact row (the item and a short title, then the project, the kind, the day it
  was added with its age and the source file) that opens a dialog with the whole entry, where it comes from (project,
  roadmap, file and section, the roadmap it was carried over from), what each answer leads to, and the answer buttons.
  The same row serves the project page's Waiting tab.
- **A broken project is asked to fix itself (RP-2):** the Error tab's one primary action, "Ask the project to fix
  it", opens a confirmation and then creates one cockpit issue in that project: it lists each broken reason with its
  evidence (run, pull request and doctor links, read times, alert names as plain text), asks for a green main branch,
  a passing doctor and a readable state, names who asked and carries a `cockpit-repair` marker. The project's routines
  fire for it as after any cockpit issue. While the issue is open the tab links it instead of the button, and a second
  press finds it rather than creating another. Promote and this button now share one confirm-and-send control, and a
  card whose action moves under its title on a phone keeps its title and line on rows of their own.
- **A broken project says why (RP-1):** a broken project's page opens on an "Error" tab, first in the tab bar with
  the number of reasons, that lists each reason with its evidence: the failed CI run with its link and time (and its
  pull request when the run comes from one), the failing doctor with its codes and job link, the failed read with its
  time and the last good read's (moved here from above the tabs), and the firing alerts with a link to Production. A
  healthy project has no Error tab and opens on Waiting; a tab named in the address still wins.
- **An assistant retries a failed broadcast send (CT-43):** the MCP write tool `retry_broadcast_send` sends a
  broadcast again to one project whose send failed, through the panel's own Retry rule, and answers that project's
  send as `get_broadcast` shows it. A project that already has its issue is refused, so a retry never creates a second
  issue.
- **An assistant reads the broadcasts (CT-42):** two MCP read tools, `list_broadcasts` (newest first, with how each
  was ordered, who sent it, when and how many projects are sending, sent, done or failed) and `get_broadcast` (each
  project's send with its issue, the failure and its reason, and the routine fires), from the same data as the
  broadcast pages.
- **An answer is done once its issue is closed, whatever its labels:** the scan reads the issue of every answer not
  yet done by its number, so an answer whose issue lost the `cockpit` label, or was created under an older label,
  turns done in the inbox and its history as soon as the issue is closed. Before, such an answer stayed "sent" for
  ever.
- **A row's arrow level with its controls:** in a row that opens a page, the arrow on the right stands on the same
  line as the row's state and controls (a sent broadcast's trash can, a switch, a badge); before, the arrow sat higher
  than a control taller than one line of text.
- **A row's state and its controls on one line:** wherever a row has a state and controls (a watched repository's
  "Readable" and its trash can, a routine's last call and its switch, a Broadcast project's state and Retry, a roadmap
  item's status and Promote), the state stands on the left and the controls on its right, on one line; before, the
  state sat on top and the controls under it. Only a state too wide to share the line on a phone lets the controls
  wrap under it.
- **A project's page opens on Waiting:** opened without a tab in the address, a project's page always shows what
  waits for you first, even when the project reports production, roadmaps or changes; a link that names a tab still
  opens that tab.
- **Leaving Scan status always works:** after Scan now the page refreshes itself only while a scan is pending or
  running, and starts the next refresh only once the previous one arrived. Before, it refreshed every 2 seconds for as
  long as the page stayed open, and when the server took longer than that to answer, each refresh replaced the one
  before and a click in the sidebar never left the page.
- **Roadmap items on the theme's fold row (CT-25):** a roadmap item's status pill, its owner-step tag and its promote
  control sit in the theme's `FoldRow` right column, lit with the bar as one box; on a phone the column falls under the
  item. The app's own `StatusActionFoldRow` is gone.
- **Row menus on the theme's menu:** the routine row's menu (Test, Replace token, Delete) and a Broadcast project row's
  menu (Open issue, Retry the fire, Retry the send) are theme-notion's `RowActionsMenu`; a routine's Delete asks in the
  menu's own dialog, which stays open and disabled, saying "Deleting…", until the routine is gone. The app's own row
  menu is gone.
- **Every row says each fact once:** an answered entry (in the inbox, its "Answered earlier" and a project's "Waiting
  for you") names its issue and who answered on the line under the entry; on the right only its state (Sent or Done,
  and the issue's routine fires) and Retry. A put-off entry shows "Put off" once and names its issue on the left, no
  longer "Later · issue #N" beside it nor "(later: #N)" in its text. Held packages name their issue (or "no issue
  named") under the package. Merges, releases and the last package update keep their state badge; the line under them
  gives only the time. Scan status says "Checked <time>" under its "Read" badge, and "Not read yet" once.
- **One control per broadcast project:** a broadcast's project row shows one button (Retry when the send failed,
  otherwise the Issue link) and puts the rest, such as retrying the routine's fire, in the same "More actions" menu as
  the routine row, so no row shows a cluster of loose buttons.
- **A tidy routine row:** a project's Routines tab says each fact once. On the right, one last-call badge with its
  result and time ("HTTP 200 · 21:04", red on an error, a grey "Never called" before the first call); under it the
  on/off switch and one "More actions" menu with Test, Replace token and Delete (last, in red, still confirmed in a
  dialog). The separate state icon and the "last call" line under the name are gone. The menu is the shared row menu
  every list row with several actions will use, and the list row's rules say so: at most one inline control, each
  fact said once.
- **Every list on the one row:** the overview (the whole row opens the project, its status on the right), the inbox and
  "Answered earlier", a project's roadmap items, queued roadmaps, open changes and waiting entries, the history's runs,
  merges, releases and doctor findings, Deploys and Packages now use the same list row. Every result there (CI,
  quality review, doctor, health, waking, deploys, package versions and updates, drift, answers) reads in the one
  colour language: running and pending are grey, no longer blue; a merge and a published release are green.
- **One list row and one result colour:** Broadcast (the sent list and a broadcast's projects), Scan status, Settings'
  watched repositories, Team members and a project's Routines and Recent fires lay out every row the same way: what
  it is on the left; its state on top of the right column and its actions under it; a row that opens something is
  one box lit on hover. Results read in one colour language, icon plus word: green done or fired, red failed, orange
  needs attention, grey none or pending.
- **Routines by provider:** the add-routine dialog starts with a Provider list ("Claude Code", the only one today) and
  shows the fields that provider asks for; each routine row names its provider. Firing, testing and reading the answer
  go through a provider adapter, while the fire queue, the limits, the fire records and Retry stay the same. Migration
  `projects/0008` moves every existing routine to Claude Code (its trigger id into the provider's settings); its token
  stays, nothing has to be pasted again.
- **Hints are "?" tooltips everywhere:** the hints under the broadcast's projects, the Repository field, each Settings
  row's title, the deploys' new-secrets badge and the packages' "no update" badge are now a "?" beside their label, the
  same one the Routines form uses; each still describes its field for assistive technology.
- **A project's history in tabs:** CI, Quality review, Merges, Releases and Doctor are tabs with icons and counts, the
  shown tab in the address (`?tab=`); each row carries its state icon and word (a run's result, "Merged", "Published"
  or "Prerelease", a doctor finding's code), an empty tab says so in one line, and a failed read shows only in its own
  tab. Broadcast ("New", "Sent N") and Settings → Team ("Members N", "Invite") use the same tabs, shared with the
  project page and the inbox.
- **Recent fires as a list, two weeks back:** a project's "Recent fires" card on the Routines tab shows one row per
  cockpit issue of the last 14 days: its number, title and fire time on the left, and a green "Fired", red "Failed",
  blue "Waiting" or grey "No routine" badge on the right (each routine's result in its tooltip), with Retry under it
  where something did not go through.
- **A fire reads only its state:** each fire shows "Routine fired", "No routine to fire" or the failure with its HTTP
  status and reason; the routine's name is in the tooltip. On a broadcast's page it sits on the line with "Sent".
- **The Routines tab works in dialogs:** "Add routine" in the card's header opens the form in a dialog; each field's
  hint is a "?" tooltip by its label; the kind is picked from a list that names it in words ("Wake on a new cockpit
  issue") and the server accepts only listed kinds; a new routine starts enabled. Each routine shows a green or orange
  icon by its name and its last call as a green or red badge; on the right sit an on/off switch, Test, "Replace token"
  (a dialog) and Delete (a confirmation dialog).
- **Removing a watched repository or a teammate asks in the same dialog:** on Settings and Settings → Team the trash
  can sits on the right of the row and opens the shared confirmation dialog, which says what goes and what stays;
  nothing is removed at once or confirmed inline any more.
- **Deleting a sent broadcast asks in a dialog:** the trash can sits inside the row's box, after the arrow, and opens a
  confirmation dialog that says the broadcast's issues stay in the projects; nothing is deleted until its Delete.
- **COCKPIT wakes projects by firing their routines:** each project gets a **Routines** tab where Claude Code
  routines are added (name, kind `cockpit-issues`, trigger id or fire URL, token, enabled), tested, given a new token,
  switched off or deleted. Right after COCKPIT opens a cockpit issue (an inbox or MCP answer, a broadcast, a roadmap
  promotion) it fires every enabled `cockpit-issues` routine of that project with `COCKPIT command: <issue link>`, as
  `routines/cockpit-command.md` of `@softure-ai/skills` expects; every issue it opens is titled `COCKPIT command: …`. Each
  fire shows on the broadcast page, the inbox answer and the Routines tab (sent, failed with the HTTP status and a
  reason, queued, or no routine) with a Retry for that issue; at most 30 fires an hour per routine and 100 in all, a
  429 waits for its `retry-after`. Tokens are stored encrypted with the new optional secret `ROUTINE_TOKEN_SECRET`
  and only their last four characters are ever shown. The overview's **Wakes on its own** now comes from COCKPIT's own
  routines only. Removed: reading a project's wake declaration from its `context/workflow.json`, and the older
  label and marker; COCKPIT creates and reads only `cockpit` issues with the `<!-- cockpit: … -->` marker.
- **One inset for list rows:** clickable rows in a card (roadmap items, queued roadmaps, sent broadcasts) keep their
  hover and open background and the lines between them inside the card's content, never past it, and everything in
  the row, an opened roadmap item's details included, starts the same 8 px in. The run-wide order "Owner at the
  keyboard" no longer repeats `Mode: owner` under its value; another mode note and an item's mode read in the
  panel's language ("Tryb: autonomiczny").
- **Delete a sent broadcast:** every row of the sent broadcasts list has a trash-can button. After a confirm, the
  broadcast and its sends leave COCKPIT's history; the issues it created in the projects stay.
- **Telemetry endpoint from a secret:** `OTEL_EXPORTER_OTLP_ENDPOINT` reaches the app, the worker and the
  migrations whether it is stored as a repository variable or as a secret (a variable wins), so export starts in
  production instead of logging "export disabled (no OTLP endpoint)".
- **COCKPIT in Grafana:** with `OTEL_EXPORTER_OTLP_ENDPOINT` (variable) and `OTEL_EXPORTER_OTLP_HEADERS` (secret)
  set, the app, the worker and the migrations export logs, traces and metrics (namespace `cockpit`, services
  `cockpit` and `cockpit-worker`). Every action leaves one structured log line: forge failures and the issue write,
  each scan and project read, inbox and MCP answers, broadcasts, the digest, MCP tool calls, settings and team
  changes, invitations and the worker's jobs; never a token, an address, a note or a broadcast's text. COCKPIT's own
  alert rules (app silent, worker silent, error series) and dashboard live in `ops/grafana/`, so its project page
  shows its health like any other project's.
- **Wake routine setup link opens:** on a project page, "Set up the wake routine" opens the routine's setup steps
  in the skills repository instead of a GitHub "page not found" (the link pointed at a `main` branch it does not
  have).
- **Issues labelled `cockpit`:** an answer or a broadcast creates its issue with the label `cockpit` (instead of the
  older label), carrying the marker `<!-- cockpit: … -->` of skills 0.39.
- **Roadmap item status above its Promote:** on a queued roadmap an item's status sits at the top of the bar's right
  column and its "Promote to work" (or the issue it became) right under it, inside the item's bar, which lights as one
  box on hover; the separate strip beside the bar is gone. The layout is the shared `StatusActionFoldRow` for every
  folding row with a status and a control.
- **Roadmap items on one grid:** on the roadmap view every item row lines up: the chevron and the item ID (now a
  grey tag, as on the project page) sit on the title's line, the status detail and the outcome start under the title,
  and the status keeps its own column (under the title on a phone). The run-wide orders keep a label whole when it
  carries code with a colon (`Owner at the keyboard (`Mode: owner`)`), show that code as a note under the value, and
  read the known labels and plain values (`no`, `at the end`, `after each item`, `after OM-8`, `up to 2 at once`)
  in the panel's language.
- **Broadcast picker in columns:** on the Broadcast compose screen the watched projects lay out in columns across the
  full width (one column on a phone), and "Pick all" and "Clear all" buttons with a count ("3 of 12 picked") replace
  unticking projects one by one. The count only includes projects still shown in the list.
- **Organisation repositories read and written again (#85):** when several forge tokens are configured and an
  organisation turns another owner's token away (a 403, even on its public repositories), reads and cockpit issues
  move on to the next token, as they did before v2026.11.24-5, and the hint that led to the refused token is dropped.
  A failed broadcast send names the refused token by its label (`FORGE_TOKEN`, `FORGE_EXTRA_TOKENS[1]`, …, never its
  text) and when it was last tried, so a Retry that fails again shows that it ran (migration `projects` 0006).
- **Screens open at once:** links no longer prefetch every visible screen (each sidebar screen and project was
  rendered in the background, twice, on every page view, and kept the server busy behind each click). A broadcast
  sends to four projects at a time, so sending to a dozen projects takes seconds instead of half a minute, and the
  rows of the broadcast lists get the padding of the app's other lists.
- **Success in green:** every state that means "all good" reads green instead of grey: a current package on the
  Packages page, a passed CI or quality review, an OK doctor and a healthy project on the overview, a passed last
  deploy and the version in production on the Deploys page. Running and pending read blue, failures red, warnings
  amber; neutral facts stay grey. An idle project's moon (sidebar and status) is blue.
- **Refresh from every screen (CT-9):** a header bar sits above every page (the menu button on a phone on its left).
  On its right, "Refresh" scans every watched project; while the scan runs the header counts up live ("2 of 5
  refreshed") with a progress bar, and when it ends the page reloads its data and shows when the projects were last
  read. The scan reports its progress through the jobs package (`GET /api/scan-progress`, signed-in users only).
- **CI from the last merged pull request:** a project whose checks run on pull requests only (no CI run on its main
  branch) shows the CI of its last merged pull request instead of "none": every workflow run at that pull request's
  head except the quality review and the deploy, failed if any failed, labelled "from PR #N" with a link, on the
  overview, the project's history, the terminal and the MCP overview (`ci.pullRequest`). A project with CI on its main
  branch is unchanged.
- **Inbox tabs per project:** the inbox groups its entries into an "All" tab and one tab per project, each with an
  icon and a counter of entries waiting. A project tab carries a short code (the initials of the repository name's
  words, `ORDER_TRACKER` → `OT`; the bare name for a one-word name or a code that would repeat) and keeps the shown
  project in the address (`?project=owner/name`). Inside a project tab the rows drop the repeated project name, the
  waiting card links the project, and the "Later" group and the answered history show that project only.
- **Projects of several forge owners are watched:** besides `FORGE_TOKEN`, the optional secret `FORGE_EXTRA_TOKENS`
  takes more fine-grained tokens, one per further resource owner (an organisation next to a personal account),
  comma-separated. Each repository is read, and its cockpit issues are created, with the first token that can read
  it; Settings lists the repositories of every token; a repository no token finds names the owner that needs a token.
  A call goes straight to the token that last read the repository or another repository of its owner, so a scan
  with several tokens asks the forge no more than with one.
- **Roadmap items read cleanly:** a closed item shows its title, status and two lines of its outcome, with an
  "Owner step" badge when it asks something of the owner; opened, the owner's step comes first in a highlighted
  block, then one table of the short facts (prerequisites, size, priority, change, mode) with no field shown twice
  (`Change` and `Depends on` fold into the change and the prerequisites), then the long fields as paragraphs. Inline
  `**Label:**` parts of the outcome and the fields become fields of their own, and HTML comments of the roadmap file
  (language markers) are never shown. The roadmap overview shows its progress on the header row, right-aligned.
- **Deploy block reads at a glance:** on a project's Production tab the version in production and the last deploy
  are two cards; the version is set large, and each step of the last deploy (deploy, verification) is a badge with
  an icon in its state's colour: passed green, skipped amber, failed red, running blue, cancelled grey. A failed
  last deploy tints its card red.
- **An answered entry is never asked again:** an entry its project re-words while settling the owner's answer (the new
  text cites the answer's issue) keeps that answer instead of returning as "changed since your answer", and a
  `(later: #N)` mark inside the text, not only at its end, puts the entry off. The issue an answer becomes now tells
  the project that every answer takes the entry off the owner queue: a Later moves the item to
  `roadmaps/roadmap-later.md` as a new item under that roadmap's own numbering (SOFTURE/SKILLS 0.37.0), and the entry
  is never re-worded in place.
- **Put-off entries leave "Waiting for you":** an entry the owner answered Later, which its project keeps in the
  queue with `(later: #N)`, is shown in its own "Put off" group with its issue, no longer counts as waiting and is no
  longer asked again as a changed entry; it can still be answered. The issue an answer becomes now tells the project
  how to settle the entry (tick it done or declined, or mark it later, regenerate `context/state.json`, close the
  issue), so the entry leaves the owner's list on the next scan.
- **Packages page:** per watched project the last nightly package-update pull request (merged, open, closed, or red
  with its failing check), the packages the routine holds back with their issue, and each `@softure-ai` package's
  locked version against the newest on npm, behind ones marked; a project without an update yet says so. The scan
  reads up to five more forge files and runs per project (no new permission, no new write) and the public npm
  registry once per package.
- **Context drift flagged:** the overview and the project page flag a project whose forge published a release after
  roadmap rows its `context/state.json` still shows as `waiting: release` ("Release v… not settled"), or whose active
  roadmap has every row done and is still live ("Finished roadmap still live"). The flag names what settles it
  (`wt-roadmap.py released <tag>`, or closing the roadmap) and is orange, not a failure: it does not change the
  project's status. Read from what the scan already stores; no new forge read, permission or migration.
- **Project page tabs:** a project's page shows its sections as one tab bar with icons and counters instead of
  stacked boxes: Waiting (the entries waiting for you, with the wake-up below them), Roadmaps (active and queued),
  Changes and, when health or deploy reports, Production. Each tab is a link (`?tab=`), so a reload, the back button
  and an answer sent from the Waiting tab stay on it; the first tab with something in it opens by default.
- **Fix:** on Settings, a repository typed (or an Add pressed) before the token's repository list arrives is no
  longer lost: the Repository field is one field from the first paint, and the list joins it when it comes (#55).
- **Fix:** `cockpit overview` no longer refuses the whole answer as unreadable when a watched project is unhealthy
  (FR-17); the CLI, the digest and the screens read one list of broken reasons.
- **Cockpit issues wake their project:** the overview, the project page and the broadcast page show what wakes
  each project when a cockpit issue lands, as it declares in `context/workflow.json` → `autonomy.ownerWordWake`:
  "Wakes on its own" (the wake routine of `@softure-ai/skills` 0.35.0), "Wakes while a run works" or
  "Waits for its next run", with a link to the routine's setup steps. The scan reads one more file per project
  (Contents read, no new permission, no new write).
- **Dependencies (2026-11-24):** `@softure-ai/mailing` 0.3.0 keys each digest recipient with the new secret
  `SOFTURE_EMAIL_KEY_SECRET` (at least 32 characters); without it the digest stays off. `deploy.json` lists the
  public paths (`publicPaths`) the edge lets through without a login, the same as the app's guard. Deploy pins move
  to `@softure-ai/deploy` 0.7.9, and every screen renders the theme's `PageLayout` (theme-notion 0.31.0).
- **Polish:** with `APP_LOCALE=pl` every screen, the sign-in, token and unsubscribe pages, the digest and invitation
  mails and the MCP tools speak Polish, with Polish dates; `<html lang>` follows. The terminal speaks Polish with
  `COCKPIT_LOCALE=pl` or a Polish terminal. English stays the default; text from the repositories is never translated.
- **One layout, fast Settings:** Settings no longer waits for the forge. The repositories the access token can read
  are read once and kept for five minutes (then refreshed in the background), the picker fills in after the page
  shows, and the page says when the list was read with a "Refresh list" button. Every screen, Settings included,
  uses the full width with the same header, spacing and cards; Team and History show breadcrumbs.
- **Broadcast:** one word to many projects. Write a title and a message, pick the watched projects (all of them at
  first) and send: each picked project gets exactly one issue labelled `cockpit` that carries the broadcast's
  marker, and its page lists every project as sent (with the issue), done (the project closed it) or failed (with
  the reason and a Retry). Sending the same form again or retrying never creates a second issue in a project.
- **Roadmap statuses:** an item's status is a short coloured word with its icon; its waiting condition or stage is
  a quiet line under the title. Pages use the full width of the screen, and a long roadmap title becomes a short
  page title with the rest as its subtitle.
- **Roadmaps:** a roadmap opens inside COCKPIT instead of on the forge: its file is read when the page opens and
  shown as its items in roadmap order (ID, title, status and outcome; opened: prerequisites, size, change, unknowns,
  risk and the rest of its fields), the progress, the start condition, the run-wide orders and the owner's steps and
  decisions. A file that cannot be read shows the items of `context/state.json` and says why.
- **Project page:** the page reads as a column of cards: what waits for you first, then the active roadmap with a
  progress bar and its open items, the queued roadmaps (each opening its roadmap view), the open changes and
  production (health and deploy); the repository and history are buttons in the header.
- **Inbox:** each entry is one compact row: its text, one quiet line with the project, kind, item, age and source
  file, and Yes / No / Later as the theme's small buttons on the right (44 px on a phone).
- **Status:** a repository added in Settings is scanned at once, and until its first read it is no longer shown
  as broken in the sidebar, the overview, the digest or the MCP answers; a read that happened and failed still is.
- **Settings:** the Repository field searches the repositories the access token can read and offers the ones not
  watched yet; picking one fills the field, and a typed `owner/name` still works. A repository missing from the list
  has to be added to the token first, as the field's hint says.
- **Settings:** the screen reads as a narrow column of cards (watched repositories, team, account), each with a
  title, one line on what it is for and its actions as the same outline buttons; Log out lines up with its neighbours.
- **Sidebar:** "Log out" is a full-width sidebar row whose text starts at the same left edge as "Signed in as …"
  and the navigation, on a desktop and in the phone's sidebar sheet.
- **App icon:** tabs, bookmarks and the iOS home screen show COCKPIT's own icon (a gauge in the theme's primary
  colours, drawn with `@softure-ai/theme-kit/next`), also on the login page, without a session.
- **Deploy:** the production stack joins the edge network the optional variable `EDGE_NETWORK` names (`softure-edge`
  by default), so it runs next to a shared Traefik whose network has another name.
- **Deploy:** the release verifies only public routes, `/api/health` and the rendered `/unsubscribe` page, since `/`
  always redirects to a sign-in and failed verify on a healthy release.

- **Terminal views:** `cockpit overview | inbox | project <owner/name> [--json]` prints the same values as the
  screens with a read token, and names the cause with no stack trace when the token or COCKPIT is missing (CMP-17).
- **Release:** the command is packed as the standalone npm package `@softure-ai/cockpit` (one bundled file, no
  dependencies, Node 22); CI runs a publish dry run that installs the packed tarball and runs it; the manual
  `publish-cli` workflow publishes it, on the owner's word only (CMP-18).
- **Lines under a roadmap item line up with its text:** on a project's active roadmap the line with the item's
  detail, its date and "Open the change" starts where the item's text starts, no longer under its ID tag. The project
  page and the roadmap view share one ID-column layout for every row led by an item's ID.

## 0.6.0 (unreleased)

Teams: the owner invites teammates, who see and answer the same projects, and every answer names who gave it.

- **Teammates:** Settings → Team (admin only) lists the members with Remove and invites by email, with resend and
  revoke; an invited teammate creates their account from the link while registration stays closed; a removed
  teammate's next request lands on the login page (CMP-19).
- **Attribution:** the inbox, the history, the project page and the cockpit issue name who gave each answer
  (CMP-19).
- **Release:** invitations are mailed through the digest's provider (`MAIL_FROM`, `RESEND_API_KEY`); without them an
  invitation stays pending ("not sent") and can be resent. The `grant-role` ops script ships in the image so the
  owner can be made admin after `create-account`; the deploy dry run checks it (CMP-20).

## 0.5.0 (unreleased)

Adapters: each project also shows its health from observability and what runs in production.

- **Health from observability:** with `GRAFANA_URL` and `GRAFANA_TOKEN` set, the scan reads each project's own alert
  rules (`ops/grafana/rules.json`) in Grafana: Healthy, Unhealthy with the firing rules (the project is broken), or
  Health unknown with the reason, in the overview and on the project page; unset, no project shows health (CMP-21).
- **Deploy state:** a project with a deploy workflow shows on its page the version in production and its last deploy
  (passed, failed at a server step, cancelled or running) with its verification and run, read from the forge with the
  same token (CMP-22).
- **Release:** production passes `GRAFANA_URL` (a variable) and `GRAFANA_TOKEN` (a secret) to the worker, both
  optional: without them health stays off and the release still deploys; the deploy dry run checks they reach the
  worker and not the app (CMP-23).

## 0.4.0 (unreleased)

The project page: one screen per project, so the owner sees where it stands and what happened without opening the
repository.

- **Project page:** each project opens as a page with its active roadmap items and stages in roadmap order, queued
  roadmaps with their start condition, open changes, the owner's entries answered as in the inbox, and links into the
  repository; a failed read keeps the last good data and names the failure (CMP-9).
- **History and doctor findings:** the page lists recent merges, releases, CI and quality-review runs, and the
  `context-doctor` findings (CMP-10).
- **Release:** the slice adds no setting, migration or service; it deploys with the existing configuration, and the
  deploy dry run stays green (CMP-11).

## 0.3.0 (unreleased)

MCP: an assistant reads COCKPIT and, with write access, answers what waits for the owner.

- **Read over MCP:** an assistant connected with a token from Settings → *Assistant access (MCP)* or through OAuth
  reads the overview, the inbox and a project's detail with the same values as the screens; text from the watched
  repositories comes between untrusted-data markers (CMP-14).
- **Answer over MCP:** a write token or an OAuth grant with write access answers an entry Yes, No or Later with a note
  through `answer_entry`, by the inbox's own rule: one cockpit issue, the entry shows sent, a repeat returns the
  first answer; a read token never sees the tool (CMP-15).
- **Release:** production passes `MCP_ALLOW_WRITES` and `MCP_DIAGNOSTICS` to the app as optional variables; the
  deploy dry run checks they arrive and that the MCP endpoint and its OAuth discovery answer (CMP-16).

## 0.2.0 (unreleased)

The digest: a daily mail with what changed, so the owner need not open COCKPIT to learn that something waits.

- **Digest mail:** once a day at `DIGEST_AT` the worker mails `DIGEST_RECIPIENTS` what shipped, what started waiting
  for them and what broke since the last digest, each with a link; nothing is sent when nothing changed, and every
  mail carries a one-click unsubscribe (CMP-12).
- **Release:** production passes the digest's settings to the app and the worker, all optional: without a sender or
  recipients the digest stays off and the release still deploys; the deploy dry run checks they arrive (CMP-13).

## 0.1.0 (unreleased)

The first usable slice: one place to see every watched project and answer what waits for the owner.

- **Sign-in and shell:** the owner signs in with the account the operator created; nobody can sign up (CMP-1).
- **Watched repositories:** the owner adds and removes repositories on the Settings screen, checked against the forge
  token (CMP-2).
- **Scan:** every project's `context/state.json` and forge facts are read on a schedule and on demand (CMP-3).
- **Inbox:** every owner-queue entry of every project in one list, oldest first (CMP-4).
- **Answers:** Yes, No or Later with a note becomes one cockpit issue in the project; the entry shows sent, then
  done (CMP-5).
- **Overview:** one row per project, grouped by status, with roadmap progress, queued roadmaps, open changes, waiting
  entries, release, CI and quality review (CMP-6), and the `context-doctor` result (CMP-7).
- **Deploy:** the production image and stack on the host's shared edge, the deploy and release workflows, the build
  info route and a deploy dry run in CI (CMP-8).
