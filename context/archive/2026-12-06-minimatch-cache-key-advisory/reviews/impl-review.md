# Implementation review: minimatch-cache-key-advisory

Verdict: approve (auto).

- Plan drift: none. Only `package-lock.json` changed: typescript-estree's nested minimatch 11.0.9 → 11.0.10.
- Correctness: no manifest change, no override; the bump is inside the parent's `^11.0.1` range.
- Tests: lint (the only consumer of this copy) and the full unit suite pass; CI runs the rest.
