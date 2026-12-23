# Research: bump-softure-skills-0-51-1

- **Skills pins:** `package.json`, `.github/workflows/ci.yml` (context-doctor) and `.github/workflows/roadmap-sync.yml`
  name the skills version; all three move together (`tests/ci/context-doctor-pin.test.ts`).
- **Checkout SHA:** `git ls-remote https://github.com/actions/checkout refs/tags/v7.0.1` answers
  3d3c42e5aac5ba805825da76410c181273ba90b1, the SHA in the order.
- **Checkout pins outside the order:** the jobs `gates`, `e2e`, `deploy-dry-run` and `cli-package` in `ci.yml`, and
  `publish-cli.yml`, also pin v4.4.0, so they keep the Node.js 20 warning. Reported to the owner, not changed here.
- **roadmap-sync:** pushes over SSH with the key the checkout step stores; it runs only on master, so its proof is the
  run on the merge commit.
