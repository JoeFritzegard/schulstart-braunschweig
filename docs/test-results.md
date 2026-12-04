# Verification on 4 December 2026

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
