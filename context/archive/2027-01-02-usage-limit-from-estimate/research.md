# Research: usage-limit-from-estimate

The week of 2026-12-26 to 2027-01-02 (00:00 UTC both ends), every job rounded up to a whole minute as the report does,
counted again under the new rules from the jobs of its runs:

| | Minutes a week | A month of 31 days |
| --- | ---: | ---: |
| As it ran | 950 | 4207 |
| CU-1: gates, e2e, deploy dry run and CLI package on master after 17 merges | −303 | |
| CU-2: e2e and deploy dry run of 5 skills bumps | −63 | |
| **After CU-1 and CU-2** | **584** | **2586** |
| CU-3: code quality (104) and the security analysis of Python (43) | −147 | |
| **After CU-3** | **437** | **1935** |

- The estimate assumes every merge is reused. A `roadmap-sync` commit still runs in full, so a week with many roadmap
  items costs more; the headroom covers it.
- The report compares the last 7 days' pace with the limit. On 2027-01-02 that window still holds the runs from before the
  changes (1125 minutes, a pace of 4982), so the report of 2027-01-04 will be above 3700 and will open its issue. The first
  report whose whole window follows the changes is that of 2027-01-11.
