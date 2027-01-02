# Implementation review: skills-bump-skips-browser-tests

- Drift from the plan: none.
- A rename is read as a removal and an addition, so a file moved out of the app into `context/` still runs everything.
- In the replay one skills bump of the week (#413) runs in full: it also changed the doctor's checkout in `ci.yml`. That is
  the rule working, so 5 of the 6 measured bumps are saved.
- What is lost: a broken install script of the skills would show in the image build only at the next full run or release.
  The same `npm ci` runs in `gates` and `cli-package` before the merge.

Verdict: approved.
