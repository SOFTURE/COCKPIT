# Plan review: nonce-content-security-policy

Verdict: approved (auto).

| # | Severity | Finding | Decision |
| --- | --- | --- | --- |
| 1 | Warning | Two `Content-Security-Policy` headers reach a page (static from `next.config`, nonce from the proxy). | Accepted as designed: the browser enforces both; the static one is a subset. The e2e reads the header and checks the nonce, so a lost nonce policy fails. |
| 2 | Warning | Enforcing at once could block a script only production loads. | Accepted: the app loads no third-party script; the e2e guard covers every screen the suite opens. |
| 3 | Suggestion | Report endpoint (`createCspReportHandler`). | Declined for now (no reader, new public route); noted in change.md. |
