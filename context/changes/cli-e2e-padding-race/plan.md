# Plan: cli-e2e-padding-race

## Approach
`linesOf` in `e2e/cli.spec.ts` turns each of this repository's lines into its cells (split on the two-space column
gap, as `readRow` does) before comparing, so a wider cell in another project's row no longer changes the comparison.

## Phase 1: Compare cells
- Files: `e2e/cli.spec.ts`.
- Done when: the spec passes locally against a built app; e2e green in PR CI with `--workers=4`.

## Progress

> `- [ ]` pending, `- [x]` done. A phase ends with ` — <commit sha>` on its done items. Never rename items.

### Phase 1: Compare cells

#### Automated
- [ ] 1.1 `linesOf` compares cells, not padding
- [ ] 1.2 Gates green: typecheck, lint; e2e in PR CI
