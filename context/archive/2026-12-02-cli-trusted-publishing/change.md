---
change_id: cli-trusted-publishing
title: "The CLI publishes to npm through trusted publishing, without a token"
status: archived
roadmap_item: null
branch: claude/project-thread-mmicga
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02
---

## Intent
`publish-cli` publishes `@softure-ai/cockpit` through npm trusted publishing (GitHub Actions OIDC), so no npm token
is stored anywhere, and version 0.7.1 is the first version published that way.

## Context
`publish-cli.yml` publishes with `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`; the token is an organisation secret.
The owner created the trusted publisher on npm for `@softure-ai/cockpit` (repository `SOFTURE/COCKPIT`, workflow
`publish-cli.yml`, environment `npm`) and asked to switch the workflow to it (2026-12-02). npm validates a pending
trusted publisher only after one publish through it, before 2026-12-04 07:54 UTC. `@softure-ai/cockpit` 0.7.0 is on
npm (published with the token), so the first OIDC publish needs a new version: 0.7.1.

Trusted publishing needs npm 11.5.1 or later; Node 22 (`.nvmrc`) ships npm 10. It also needs `id-token: write` and
the package's `repository.url` to name the repository, both already in place.

## Constraints
- The owner's word covers this change and one `publish-cli` run for 0.7.1 (owner, 2026-12-02, "ustawione
  przestaw"); no app release, tag or deploy.
- The workflow still runs only on `workflow_dispatch`, keeps the dry run, the "already published" stop and
  `--provenance`.

## Notes
- Research skipped: the whole surface is one workflow file, its header, the README paragraph and the version; the npm
  trusted publishing requirements are named above.
- Frame skipped: the outcome is the owner's explicit order.

## Decisions (auto)
- npm is raised in the job with `npm install --global npm@^11.5.1` rather than moving the job to another Node
  version, so the published bundle is built on the same Node as CI.
- `setup-node` keeps `registry-url`: npm prefers the OIDC exchange over the empty token line it writes.
- A guard test pins the token-free publish (no `NODE_AUTH_TOKEN`, no `secrets.`, the npm upgrade, `id-token: write`,
  environment `npm`, `--provenance`).

## Done
`publish-cli` publishes through npm trusted publishing and reads no npm token; the CLI is at 0.7.1. Guard test red
first, gates and the publish dry run green.
