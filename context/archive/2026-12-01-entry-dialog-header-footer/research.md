# Research: entry-dialog-header-footer

- `src/inbox/inbox-entry-dialog.tsx`: the row plus a theme `Dialog` (`size="wide"`, half the viewport from `lg`, no
  max height or inner scroll); `DialogHeader` holds the title and a description with the kind badge and hint; the body
  is a prop. Used only by `InboxRow`, which serves `app/(app)/inbox/page.tsx` and the project page's Waiting tab
  (`src/project-page/project-page-sections.tsx`).
- `src/inbox/inbox-row.tsx` builds the body: three sections, the answer form (`AnswerForm`) at the end of the last one.
  `answerMeanings` strings carry their own label ("Zrobione: …").
- `src/inbox/entry-summary.ts`: title = first clause (≥ 3 words) else the text cut at 80; the VC-17 text's first clause
  is "Owner step" (2 words), so the title falls back to the cut text. The item suffix regex requires `(VC-17)` at the very
  end, so `(VC-17).` stays in the body.
- Theme 0.43.0 `DialogContent size="form"`: `max-h-[calc(100dvh-2rem)] overflow-y-auto md:max-w-2xl`, padding `p-6`;
  `DialogFooter sticky`: `sticky -bottom-6 -mx-6 -mb-6 border-t bg-popover px-6 py-4`. No sticky header (AI#1576);
  the mirror classes go on `DialogHeader` in our shared component.
- E2e: `e2e/open-entry.ts` opens via `[data-entry-title]` and waits for animations; `e2e/polish.spec.ts` checks the
  Polish headings and takes the dialog screenshots; `e2e/inbox.spec.ts` answers from the dialog.
