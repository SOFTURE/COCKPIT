---
project: "COCKPIT"
roadmap: ci-usage
version: 4
status: ready
prd_version: 8
updated: 2027-01-02
---

# Roadmap ci-usage: the same safety with fewer CI minutes

> Run-wide orders, read by orchestrators (not parsed):
> - Start: ordered by the owner on 2027-01-02 (cockpit issue SOFTURE/COCKPIT#429): the whole roadmap, item by item;
>   what needs the owner goes to the inbox with a recommendation and the rest goes on
> - Never lost (#429): tests before a merge, the gate before a deploy, the security scans
> - Push main branch: no
> - Archive roadmap: at the end, after a measurement with the `ci-usage` workflow and its budget lowered to the new level
> - Release: no, and no deploy (#429)
> - Parallelism: 1 for CU-1 and CU-2 (one workflow file); CU-3 was dropped (#438)
> - Owner at the keyboard: none (CU-3 was dropped, #438)

## At a glance

| ID | Change | Outcome | Depends on | Mode | Status |
| --- | --- | --- | --- | --- | --- |
| **CU-1** | `master-reuses-green-pr-result` | a merge whose tree its pull request already tested green skips gates, e2e, deploy-dry-run and cli-package on master; any other push to master runs them all | — | autonomous | done |
| **CU-2** | `skills-bump-skips-browser-tests` | a pull request that changes only the installed skills, their version and `context/` passes without e2e and the deploy dry run | CU-1 | autonomous | done |
| **CU-3** | `code-analysed-once` | CodeQL runs once per change, for security, over the code this repository owns: TypeScript and the workflows | — | owner | dropped (declined by the owner, #438) |
| **CU-4** | `ci-savings-measured-after` | a full week after the changes is measured with the `ci-usage` workflow and set beside the week before; the usage limit is lowered to the new level and the roadmap is archived | — | autonomous | ready |

## Order

**Feedback point:** F-1 (owner, 2027-01-02, #427): find what uses the most CI minutes and why, and plan the savings, each
with its minutes a week and what must not be lost: tests before a merge, the deploy and security.

**Optimising for:** minutes saved per risk taken.
**First proof:** CU-1, more than half of the saving.
**Main risk:** a green check that tested nothing; every item names what keeps running.
**Money:** none today. The repository is public and runs on GitHub's standard runners, which are free. The savings buy
shorter queues and less waiting, so a project that pays for its runners comes first.

**Expected result:** from 621 job minutes a week (2026-12-26 to 2027-01-02) to about 340 (about 250 was planned with CU-3, dropped in #438).

CU-1 goes first because it saves the most; CU-2 edits the same file, so it follows. CU-3 was dropped (#438); CU-4 measures without it.

**Sizes:** relative to each other, never hours or dates. S: one rule or setting. M: a new decision step with its tests.

### Starting point
- CI: five required jobs on every pull request and again on every push to master, superseded runs cancelled
  (`.github/workflows/ci.yml`).
- Analysis: CodeQL for security and for code quality, both from the repository settings.
- Measurement: the weekly `ci-usage` workflow. The full report and what was left alone:
  `context/archive/2027-01-02-ci-usage-measured-weekly/research.md`.

### Lanes
| Lane | Chain | Owns | Note |
| --- | --- | --- | --- |
| A | CU-1 → CU-2 | `.github/workflows/ci.yml` | serial |
| B | CU-4 | the usage limit | a full week to measure; CU-3 was dropped (#438) |

### Slices
| Slice | Items | Size |
| --- | --- | --- |
| **1. Nothing tested twice** | CU-1 | 1 M |
| 2. Nothing tested for no reason | CU-2, CU-3 | 2 S |
| 3. Proven and closed | CU-4 | 1 S |

## Items

### CU-1: Master reuses the green result of its pull request
- **Change ID:** `master-reuses-green-pr-result`
- **Status:** done
- **Outcome:** a merge whose tree its pull request already tested green skips gates, e2e, deploy-dry-run and cli-package on master; any other push to master runs them all
- **Prerequisites:** —
- **Touches (estimate):** `.github/workflows/ci.yml`, `tests/ci/`
- **Size:** M
- **Input:** context/changes/master-reuses-green-pr-result/change.md
- **Unknowns:** how a push finds its pull request's result by tree and not by name (owner: research; blocks: no); what the readers of master's CI (the doctor, `wt-main-ci.py`, COCKPIT's own scan) make of skipped jobs (owner: research; blocks: no)
- **Risk:** an untested commit reaching master as green. Must not be lost: every check before a merge, and a full run whenever the tree differs, the result is missing or the push has no pull request; `context-doctor` keeps running on every push. What is lost: a second run that could show a flaky test
- **Baseline:** 223 job minutes a week on `push`, without `context-doctor`. Estimated saving: **about 220 minutes a week**; measured with the `ci-usage` workflow before and after
- **PRD refs:** F-1

### CU-2: A skills bump skips the browser tests
- **Change ID:** `skills-bump-skips-browser-tests`
- **Status:** done
- **Outcome:** a pull request that changes only the installed skills, their version and `context/` passes without e2e and the deploy dry run
- **Prerequisites:** CU-1 (the same workflow file)
- **Touches (estimate):** `.github/workflows/ci.yml`, `tests/ci/`
- **Size:** S
- **Input:** context/changes/skills-bump-skips-browser-tests/change.md
- **Unknowns:** how to prove from the lockfile that no other package moved (owner: research; blocks: no)
- **Risk:** a runtime package slipping through as a skills bump. Must not be lost: gates and `context-doctor` on every pull request, and the full set for any other file or package; when in doubt everything runs. The required checks must still report
- **Baseline:** 6 such pull requests in the week, 67 minutes of e2e and deploy dry run. Estimated saving: **about 65 minutes a week**; measured with the `ci-usage` workflow before and after
- **PRD refs:** F-1

### CU-3: The code is analysed once
- **Change ID:** `code-analysed-once`
- **Status:** dropped (declined by the owner, #438)
- **Outcome:** CodeQL runs once per change, for security, over the code this repository owns: TypeScript and the workflows
- **Prerequisites:** —
- **Touches (estimate):** repository settings only (code quality, code scanning default setup); no file
- **Size:** S
- **Input:** context/archive/2027-01-02-code-analysed-once/change.md
- **Unknowns:** whether the owner uses the code quality findings (owner: owner; blocks: no, the step asks for it)
- **Risk:** losing a security check. Must not be lost: the CodeQL security analysis of TypeScript and of the workflows, on every pull request, on master and weekly. Python is only in the installed skills, which their own repository owns
- **Baseline:** 57 minutes a week of code quality analysis and 26 of Python. Estimated saving: **about 83 minutes a week**; measured with the `ci-usage` workflow before and after
- **PRD refs:** F-1

### CU-4: The savings are measured and the limit follows
- **Change ID:** `ci-savings-measured-after`
- **Status:** ready
- **Outcome:** a full week after the changes is measured with the `ci-usage` workflow and set beside the week before; the usage limit is lowered to the new level and the roadmap is archived
- **Prerequisites:** — (CU-3 was dropped, #438)
- **Touches (estimate):** the usage limit, `context/`
- **Size:** S
- **Input:** context/changes/ci-savings-measured-after/change.md
- **Unknowns:** —
- **Risk:** a limit set from a week that still holds runs from before the changes, which would be too high, or one so low that a roadmap's own week trips it. The first full week after CU-1 and CU-2 ends on 2027-01-09
- **Baseline:** 621 job minutes a week (2026-12-26 to 2027-01-02). The same week under CU-1 and CU-2: 340. The settings of CU-3 stay, so 340 is the level to expect
- **PRD refs:** F-1

## Before the next release

## Owner decisions and checks
- [x] **CU-3** Wyłącz podwójną analizę kodu w ustawieniach repozytorium — declined: #438
  - why: CodeQL analizuje każdą zmianę dwa razy (bezpieczeństwo i jakość kodu) i czyta Pythona, który jest tylko w zainstalowanych skillach. To około 83 z 621 minut CI tygodniowo. Rekomendacja: tak; analiza bezpieczeństwa TypeScriptu i workflow zostaje bez zmian.
  - steps:
    1. W ustawieniach repozytorium na GitHubie wyłącz Code quality.
    2. W ustawieniach Code scanning otwórz domyślną konfigurację CodeQL i odznacz język Python. Zostaw JavaScript/TypeScript i GitHub Actions.
  - done: projekt sprawdza, że analiza bezpieczeństwa nadal działa na TypeScripcie i workflow, mierzy minuty i zamyka CU-3.
  - no: ustawienia zostają, CU-3 odpada z roadmapy.
  - later: CU-3 przechodzi do roadmapy na później.
  - refs: `context/archive/2027-01-02-code-analysed-once/change.md` (zakres); `context/archive/2027-01-02-ci-usage-measured-weekly/research.md` (pomiar)
- [ ] Dodaj klucz API Ubicloud, żeby koszt CI pochodził z faktury
  - kind: secret
  - why: COCKPIT liczy koszt CI wobec budżetu 50 USD. Bez klucza koszt Ubicloud to szacunek z cennika (z narzutem 17%), z kluczem to kwota z bieżącej faktury. Rekomendacja: tak; bez klucza wszystko działa, tylko mniej dokładnie.
  - steps:
    1. W konsoli Ubicloud otwórz projekt, w którym działają runnery, i w Tokens utwórz token (Create Token). Ogranicz jego dostęp i w Access Control nadaj mu tylko `Project:billing`.
    2. W repozytorium na GitHubie otwórz Settings, Environments, `production` i dodaj sekret `UBICLOUD_API_TOKEN` z tym tokenem.
    3. W tym samym miejscu dodaj zmienną `UBICLOUD_PROJECT_ID` z identyfikatorem projektu Ubicloud (zaczyna się od `pj`).
  - done: klucz zadziała od najbliższego wydania; po nim projekt sprawdza, że koszt pochodzi z faktury.
  - no: koszt Ubicloud zostaje szacunkiem z cennika.
  - later: krok przechodzi do roadmapy na później, a koszt pozostaje szacunkiem.
  - refs: `README.md` (What CI costs); `context/archive/2027-01-02-ci-cost-budget/change.md` (zakres)

## Done
- **CU-1** `master-reuses-green-pr-result`: a merge whose exact tree its pull request tested green on the first attempt runs only `context-doctor` on master; every other push and every doubt runs everything; archived in `archive/2027-01-02-master-reuses-green-pr-result/`
- **CU-2** `skills-bump-skips-browser-tests`: a pull request that changes only the installed skills, their version and `context/` runs no e2e and no deploy dry run; the app's stylesheet no longer takes words from those files; archived in `archive/2027-01-02-skills-bump-skips-browser-tests/`

## Decisions (auto)
- Items for caches, schedules or a split e2e → none: the measurement shows little or nothing to save there.
- CU-3 → an owner entry from the start: it turns off one analysis and narrows the security one, and only the owner decides that.
- CU-3 → dropped by the owner (#438): the code analysis settings stay as they are. "Close ci-usage without it" is read as
  finishing the roadmap without CU-3: CU-4 no longer waits for it, and the closing measurement ordered in #429 stays.
- CU-4 → added for the last point of the owner's order (#429), which had no item. It waits for a full week.
