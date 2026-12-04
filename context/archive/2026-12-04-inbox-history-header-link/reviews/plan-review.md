# Plan review: inbox-history-header-link

Verdict: approve (auto).

## Findings
- Suggestion (accepted): the e2e for the second test read the Inbox view tab's count; with the view tabs gone it reads
  the All project tab's count, which counts the same waiting rows (`buildInboxTabs`), against the sidebar and heading.
- Checked: no other code links to `?view=answered` except the two e2e specs (grep); `loading.tsx` covers the nested
  route; the page-layout test picks up the new page automatically.
