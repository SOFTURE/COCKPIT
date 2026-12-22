# Research: review-round-9

| # | Important finding | Where |
| --- | --- | --- |
| 1 | The roadmap page and MCP cut a wrapped run-wide order at its first line, the release order's conditions included | `src/roadmap/parse-roadmap.ts` |

Minor, fixed here: a roadmap without open items could be promoted;
a project without a state file read as "not readable" when another owner's token was refused; owner steps of a roadmap
without items were hidden; a note under "no prerequisites" added one; update checks counted an older run of the same
workflow; MCP left out who gave an earlier answer and called a repeated broadcast harmless; the Node version in the
README; tests of a rate limit on the new read and of a staging run on a release tag.

Minor, left: a finished promotion can be sent again until the next scan; an old `ci.yml` run beats newer push checks; "Waiting N" on Projects counts answered entries; the Board says
nothing was sent when the answer was lost, and takes 100 picks at most; two owner scripts are not run in the image by CI;
an old version in the comments of two workflow files.
