---
change_id: ubicloud-invoice-checked
title: "The CI cost comes from Ubicloud's invoice, checked on the live account"
status: new
roadmap_item: null
branch: null
created: 2027-01-02
updated: 2027-01-02
archived_at: null
---

## Intent
With the owner's Ubicloud API token in place, the CI cost comes from the provider's current invoice, and one live read is
compared with the provider's console.

## Context
Left over from `ci-cost-budget` (SOFTURE/COCKPIT#437, `context/archive/2027-01-02-ci-cost-budget/`): the invoice reader was
tested against the published API description only, because no key existed yet.

## Constraints
- It waits for the owner's step below and for a release that carries `ci-cost-budget`; it orders neither.

## Roadmap handoff
- **Owner step:** Dodaj klucz API Ubicloud, żeby koszt CI pochodził z faktury
  - why: COCKPIT liczy koszt CI wobec budżetu 50 USD. Bez klucza koszt Ubicloud to szacunek z cennika (z narzutem 17%), z kluczem to kwota z bieżącej faktury. Rekomendacja: tak; bez klucza wszystko działa, tylko mniej dokładnie.
  - steps:
    1. W konsoli Ubicloud otwórz projekt, w którym działają runnery, i w Tokens utwórz token (Create Token). Ogranicz jego dostęp i w Access Control nadaj mu tylko `Project:billing`.
    2. W repozytorium na GitHubie otwórz Settings, Environments, `production` i dodaj sekret `UBICLOUD_API_TOKEN` z tym tokenem.
    3. W tym samym miejscu dodaj zmienną `UBICLOUD_PROJECT_ID` z identyfikatorem projektu Ubicloud (zaczyna się od `pj`).
  - done: klucz zadziała od najbliższego wydania; po nim projekt porównuje koszt z konsolą Ubicloud i zamyka tę zmianę.
  - no: koszt Ubicloud zostaje szacunkiem z cennika, a zmiana odpada.
  - later: krok przechodzi do roadmapy na później, a koszt pozostaje szacunkiem.
  - refs: `README.md` (What CI costs); `context/archive/2027-01-02-ci-cost-budget/change.md` (zakres)
