# Plan review: bump-softure-packages-2026-12-15

Verdict: approved, no findings.

- The plan covers the seven packages that move and every gate the routine names.
- Every pin a guard test checks moves together (deploy workflows, deploy.sh CLI and tools image, context-doctor's
  skills version).
- deploy 0.7.17 changes the generated server script; the plan applies exactly that template diff and keeps the
  app's own differences. jobs ships no new migration. testing 0.8.3's Playwright peer is followed by the e2e image.
