# Plan review: entry-dialog-header-footer

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Splitting on commas can cut a conditional sentence ("if X, do Y") into fake steps. | Only `;` or two or more top-level commas make steps; one comma stays prose; tested. |
| 2 | Warning | Moving the answer form into a sticky footer: the note textarea after a choice makes the footer tall on a phone. | Footer keeps the form; `size="form"` caps the dialog at the viewport and the body scrolls; checked at 390 px in e2e. |
| 3 | Suggestion | `answerMeanings` strings repeat the answer label. | Labels render from `getAnswerLabel`, meanings lose the prefix in `en` and `pl`. |
| 4 | Suggestion | The original text hidden in a disclosure could hide a detail the steps lost. | The disclosure is always present when steps or a reference were derived. |

## Decisions (auto)
- All findings applied. Verdict: ready to implement.
