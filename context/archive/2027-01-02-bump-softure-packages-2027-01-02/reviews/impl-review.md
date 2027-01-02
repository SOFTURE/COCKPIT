# Implementation review: bump-softure-packages-2027-01-02

Verdict: approved, no open findings.

- The lockfile moves the three packages and nothing else; the tree holds one copy of each.
- The capture comparison found one change of look (two badge icons, 12 to 14 px). Fixed in the app; both e2e assertions
  were red ("Received: 14px") before the fix and green after it. Filed as SOFTURE/AI#2183.
- Other icons of the app with a size of their own sit outside a badge, or in a button, whose rule skips sized icons.
