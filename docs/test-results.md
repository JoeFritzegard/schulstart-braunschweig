# Verification on 12 December 2026

| Check | Result |
| --- | --- |
| Locked dependency installation | Passed on Node.js 24.22.3 |
| JSON validation and release validation | Passed: 27 schools, 15 event slots, 3 enrollment periods |
| Astro and TypeScript | Passed: zero errors, warnings or hints |
| Static production build | Passed: 32 HTML pages and 16 ICS files |
| Existing Playwright suite | All 22 tests passed across desktop Chromium and Pixel 7 emulation, including filters, calendars, sharing, internal links, responsive layout and automated accessibility checks |
| Source monitor | 37 successful checks, 16 failures; details and review scope in research.md |
| Live website | Existing GitHub Pages homepage returned HTTP 200; latest listed deployment and monitoring workflows succeeded |

The checks above were completed locally before publication. The source monitor's first local run establishes a baseline, so zero reported differences does not mean sources have not changed since 4 December. Twelve PDF checks could not run because this Windows environment lacks `pdftotext`; existing confirmed data was preserved. The dates edited in this update were checked against official HTML sources.

## Earlier verification on 4 December 2026

| Check | Result |
| --- | --- |
| Clean npm installation from the lockfile | Passed |
| JSON validation | Passed for 18 schools, 11 event slots, 3 school enrollment periods |
| Astro and TypeScript | Passed with zero Astro diagnostics |
| Static production build | Passed with 23 HTML pages and 12 ICS files |
| Playwright | 20 passed on desktop Chromium and Pixel 7 emulation |
| Rendered external links | 60 unique HTTPS links responded after redirects. A Lessinggymnasium link goes to an institutional login, which is marked in the school profile |
| Source monitor | 41 successful HTML or PDF checks and 1 failure in the baseline run. The unavailable Lessinggymnasium site has a separate municipal fallback |
| Change report | A staged previous-date snapshot produced one change on a live recheck. An unchanged repeat produced no alert |
| Release gate | Rejected publication with unapproved operator and privacy information as intended |
| GitHub Actions configuration | Both workflow YAML files parsed and referenced deployment action tags were reachable |

The Playwright suite covered search, URL filter restoration, sorting, direct school URLs, times and overlapping intervals, calendar exchange, the clipboard/native sharing calls, WhatsApp URL construction, keyboard focus, responsive layout, and linking under the project base path. Automated axe checks passed on representative paths in both viewports. Native system share and clipboard were simulated for reproducibility. A real user's WhatsApp posting or system share sheet and manual assistive technology coverage remain to be tested.

The application was checked through its private Cloud preview. GitHub rejected the available authentication and public release still requires the operator's approved details. Neither workflow has run on a live repository yet.
