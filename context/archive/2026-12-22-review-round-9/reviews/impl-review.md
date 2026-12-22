# Implementation review: review-round-9

Reviewed by the agents of round 10, who wrote none of these fixes. Verdict: approved. Round 10 reviewed the whole project
again and found nothing critical and nothing important in any of its four areas, which ends the loop ordered in #366.

Minor findings of round 10, left:
- a token without the Issues permission reads as "no cockpit label" when another owner's token is asked after it;
- a dispatch whose answer breaks off reads as "no answer", not as "may have run";
- an input named like a built-in object member breaks the Actions form;
- the roadmap header shows a YAML comment, and an ID named in a prerequisite's prose counts as one;
- a carried item in a state written by skills before 0.48.0 counts as open;
- MCP gives no general meaning of an answer when the project wrote none, sends the whole history, and calls a repeated
  workflow retry harmless; any member may list workflows, though only an admin may run one;
- the history page reads the fires of all sends at once; dropping a stale token pick has no test.
