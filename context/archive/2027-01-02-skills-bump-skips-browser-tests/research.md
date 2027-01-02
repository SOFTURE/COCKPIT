# Research: skills-bump-skips-browser-tests

## What a skills bump touches
Every bump in the measured week changed `.claude/skills/`, `.claude/softure-skills.json`, `AGENTS.md`, `context/`, the
version in `package.json` and `package-lock.json`, and the pin in `ci.yml` and `roadmap-sync.yml`.

## How to prove that no other package moved
- Parse both lockfiles and both manifests, take out the skills' version, and compare the rest. Anything left that differs
  is another change. The skills must come from npm's registry, under their own name, with an integrity hash.
- The skills have no dependencies. One they gained would stay in the comparison and bring the full run.
- The two workflow files must be equal once the pinned version is taken out.

## Does none of it reach the app?
- It did. Tailwind reads every tracked text file, so words in `AGENTS.md`, `.claude/` and `context/` became rules in the
  production stylesheet: a probe class written in each of the three was in the built CSS. Without a fix, "only
  documents change" would not mean "the app is the same".
- With the three left out of Tailwind's sources the probes are gone. 14 other class names left the stylesheet with them;
  no file of the app uses one, and the SOFTURE packages use them only under their own `sft:` prefix, in their own CSS.
- The image's build context holds these files, but only the builder stage reads them; nothing of them is copied on.
- The skills have an install script, which `npm ci` runs. `gates` and `cli-package` run `npm ci` on every pull request.

## How a required check behaves
A job skipped by its `if:` counts as passed for the ruleset; a workflow left out by a path filter never reports and
would block the merge. So the condition sits on the jobs.

## On master
CU-1 asks for all four jobs green. A skills bump's pull request has two of them skipped, so its merge would run in full
and lose the saving. The same rule, applied to the merge's own diff, makes those two optional there.
