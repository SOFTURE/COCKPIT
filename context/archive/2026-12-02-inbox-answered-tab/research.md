# Research: inbox-answered-tab

## Today
- `app/(app)/inbox/page.tsx` renders one page: project tabs (`buildInboxTabs`, `?project=`), then the cards Waiting
  for you, Answered waiting for the project, Put off, and Answered earlier (`inbox.history`, newest first, all of it).
- `buildInbox` (`src/inbox/build-inbox.ts`) builds `history` from recorded answers whose entry the project no longer
  lists; each `HistoryRow` carries `answeredAt`. MCP (`src/mcp/cockpit-reader.ts`) and CLI read the same `Inbox`.
- Screens with sections use `PageTabs` + `TabPanel` + `pickTab`/`tabHref` (`app/(app)/scheduled/page.tsx`,
  project page, history page). The tab key lives in the address.
- `InboxEntryDialog` keeps its dialog open across a remount through a module-level set of open keys: answering moves a
  row between cards of the same page, which only works while both cards render on the same tab.
- E2e: `e2e/row-facts.spec.ts` checks an Answered earlier row on `/inbox?project=…`; `e2e/answer.spec.ts` and
  `e2e/inbox.spec.ts` use the waiting and answered lists only.

## Risks
- A second TabBar above the project tabs: two navigations need distinct labels (`Inbox sections`, `Projects with
  entries`).
- Known TabBar full reload on a tab click (SOFTURE/AI#1575): not changed here.
