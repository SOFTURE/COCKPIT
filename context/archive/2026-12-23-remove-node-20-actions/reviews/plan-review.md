# Plan review: remove-node-20-actions

Verdict: approved, no open findings.

- Every action in every workflow is accounted for, the failure-only upload included.
- `publish-cli` cannot be run without the owner's word; the one breaking change that touches it was checked locally.
