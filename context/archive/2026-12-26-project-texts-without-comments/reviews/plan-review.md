# Plan review: project-texts-without-comments

- An entry answered before the fix would open again, because its stored text still has the markers: the answer's text is
  cleaned when it is read. Accepted, tested.
- Until the first scan after a deploy the stored state still has the markers: the stored entries are cleaned too. Accepted,
  tested.
- A text with an unclosed comment at its start would leave a blank entry: it stays as it is. Accepted, tested.
- An entry that tells the owner to write a marker quotes it in a code span: code spans are kept. Accepted, tested.

Verdict: ready.
