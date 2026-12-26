# Implementation review: project-texts-without-comments

- Drift from the plan: none.
- The pattern reads its text once, also with many unclosed comments: an unclosed one runs to the end.
- An issue still defuses every `<!--` it quotes, so a marker kept in a code span cannot pass for one of COCKPIT's.
- Left: until the first scan after a deploy, roadmap texts from a state stored earlier can still show a marker.

Verdict: approved.
