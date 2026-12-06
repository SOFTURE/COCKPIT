# Plan review: minimatch-cache-key-advisory

Verdict: approve (auto).

- The bump stays inside the parent's declared range (`^11.0.1`), so no manifest change is needed.
- Lint is the only consumer (typescript-eslint's file matching); the lint gate covers it.
- The alert's own state after the merge is the end check, read from the Dependabot API.
