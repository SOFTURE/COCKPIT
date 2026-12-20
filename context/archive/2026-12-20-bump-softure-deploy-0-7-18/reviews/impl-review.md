# Implementation review: bump-softure-deploy-0-7-18

Verdict: approve.

- Drift: none. The diff matches the plan's file list; `deploy.sh` follows the 0.7.17 → 0.7.18 template diff, keeping
  the app's own parts (`-pg16`, off-site env names, backup CLI).
- Correctness: `TOOLS_REPOSITORY` is defined before every use (`select_tags` in `tools-images`); the retry returns the
  first status for anything but 125 and never repeats a `--stdin` call; `bash -n` passes.
- Tests: two new guard tests plus the moved pin test, red on the old script, green on the new one.
- Security: no new secret, no loosened check; the helper image keeps pinned digests.
