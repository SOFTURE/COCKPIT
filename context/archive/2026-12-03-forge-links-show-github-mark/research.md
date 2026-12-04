# Research: forge-links-show-github-mark

## Today (master 0acf091)
- theme-notion 0.51.0 (installed) already ships the parts #1634 promised: `GitHubIcon`, `ExternalTextLink`
  (`{ icon, label, hint }`, opens a new tab with `rel="noreferrer"`, draws the icon after the text in the muted colour,
  adds a `sr-only` hint) and `ListEntry external`. 0.52.0 adds only `actionsPlacement`: no theme bump is needed.
- `src/shell/external-text-link.tsx` is a local copy of that look with the icon before the text (Grafana links on
  Production and Monitoring, `health-chip.tsx`, `alert-states-section.tsx`, `log-lines-section.tsx`).
- `forgeLink.hint` ("opens GitHub in a new tab") exists in `messages/*.ts` (BD-2) and is threaded as a prop to rows.
- The forge web origin is `getForgeWebUrl(FORGE_API_URL)` (`src/forge/web-url.ts`): `https://github.com`, or the fake
  forge `https://forge.example.test` in e2e.

## Hand-written links that open a new tab (`grep -rn 'target="_blank"' src`)
| File | Link | Destination |
| --- | --- | --- |
| `src/overview/overview-row.tsx:38,44,61` | run, its pull request, issue | forge |
| `src/inbox/inbox-row.tsx:154` | previous answer's issue | forge |
| `src/inbox/answer-facts.tsx:22` | answer's issue | forge |
| `src/inbox/answer-form.tsx:36` | sent issue | forge |
| `src/broadcast/send-row.tsx:66` (outline button), `:123` | issue, dispatched run | forge |
| `src/plan/plan-card.tsx:137`, `src/plan/send-picks-dialog.tsx:65` | card issue, sent issue | forge |
| `src/shell/confirm-issue-form.tsx:68` | sent issue (touch size, compact on phone) | forge |
| `src/routines/wake-chip.tsx:81` | routine session | claude.ai (web) |
| `src/adapters/packages/packages-details.tsx:55,77` | update PR, held issue | forge |
| `src/adapters/deploy/deploys-list.tsx:74`, `deploy-details.tsx:116` | last deploy | forge run, or the platform's deployment |
| `src/adapters/deploy/deploy-details.tsx:94` | deployed site | web |
| `src/project-page/project-page-sections.tsx:60` `ExternalAnchor` (items' change link, change id link, error tab `External`, history CI source) | forge |
| `src/shell/action-link.tsx:20` (`ActionLink isExternal`: repository, roadmap file) | forge |
| `src/shell/inline-markdown.tsx:30` | any `[text](url)` in a project's file | forge or web |

Mixed destinations (deploy run vs platform deployment, inline markdown) can only be told apart by host, so the choice
belongs to the shared link, not to each caller.

## Risks
- Client components (`answer-form`, `plan-card`, `send-picks-dialog`, `confirm-issue-form`) cannot read the server's
  `FORGE_API_URL` or messages: the hint and the forge origin must reach them without prop threading through 15 sites.
- e2e specs that assert link names exactly (`getByRole("link", { name })`) see the hint appended to the name.

## SOFTURE modules
theme-notion covers the look (`ExternalTextLink`, `GitHubIcon`); COCKPIT adds only the destination choice and copy.
