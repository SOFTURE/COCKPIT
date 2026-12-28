# Plan review: empty-roadmap-is-no-read-error

- A table whose rows COCKPIT cannot read (an ID that is not bold) must not pass for an empty one: any table row after the
  separator keeps the warning. Accepted, tested.
- A state scanned earlier can still name items the file no longer has: the file wins, as for any roadmap it reads.
  Accepted, tested.
- Counting every step hides how many are open: the hint says both numbers. Accepted, tested.

Verdict: ready.
