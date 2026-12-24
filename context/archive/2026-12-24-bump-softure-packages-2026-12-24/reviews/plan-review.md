# Plan review: bump-softure-packages-2026-12-24

Verdict: approved, no findings.

- Every changelog crossed was read; only deploy asks for steps, and each one is in the plan.
- The new Postgres digest was compared with the old one in the registry: same Postgres build, same Debian release.
- The reusable workflows at the new pin differ only in the CLI version and `--ignore-scripts`.
