# Plan review: bump-softure-skills-0-50-0

Verdict: approved, no open findings.

- The bump alone would make COCKPIT refuse this repository's own state; the plan covers the reader in the same change.
- The new fields are optional in the reader although the contract requires `release_pending`: older versions share the
  schema, and a reader stays lenient where the writer is strict.
