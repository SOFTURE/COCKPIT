# Plan: orange-app-icon

## Goal
The tab icon and the home screen icon are orange, and the home screen icon stays orange in dark mode.

## Out of scope
The screens' colours, a web app manifest, a release.

## Approach
`src/brand/app-icon-theme.ts` extends the theme with the icon's two colour pairs. The tab icon draws the light one, the
home screen icon the dark one, because iOS takes a single image and would turn a white glyph on orange into white on black.
Rejected: white on orange for iOS (the reported fault again); an orange glyph on white (the glyph shade that reaches 4.5:1 on
white falls below it once iOS darkens the ground); swapping the link by script (iOS keeps the image from the moment it is
added).

## Phase 1: Icon colours
Discipline: TDD.
- `src/brand/app-icon-theme.ts`, `app/icon.tsx`, `app/apple-icon.tsx`, `tests/app/app-icon-theme.test.ts`,
  `e2e/app-icon.spec.ts`, `CHANGELOG.md`.
- Done when (automated): tests that read the drawn pixels and the contrast fail on master and pass here; typecheck, lint
  and unit tests are green; the production build serves both icons to a visitor without a session.

## Progress
### Phase 1: Icon colours
#### Automated
- [x] 1.1 The drawn colours are red on a build with master's icons (`#0171cf` where `#cb4c0a` is expected), green here
- [x] 1.2 typecheck, lint and unit tests green (2190 passed)
- [x] 1.3 e2e `app-icon.spec.ts` green on a production build (2 passed); both icons inspected as images
