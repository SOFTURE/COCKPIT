# Plan review: test-template-before-workers

Verdict: approved, no findings.

- Fixes the measured cause (parallel first-wave migrations inside hooks) instead of raising `hookTimeout`.
- Uses only the package's public API; the package gap is filed (SOFTURE/AI#1756) so the local entry is temporary.
- The red test fails on master in isolation and guards the setup order afterwards.
