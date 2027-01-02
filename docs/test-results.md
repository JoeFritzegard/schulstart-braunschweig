# Verification on 2 January 2027

| Check | Result |
| --- | --- |
| JSON and release validation | Passed: 28 schools, 17 event slots, 4 enrollment periods |
| Astro and TypeScript | Passed with zero errors, warnings or hints |
| Static production build | Passed: 33 HTML pages and 18 ICS files |
| Existing Playwright suite | 22 tests passed across desktop Chromium and Pixel 7 emulation |
| Source monitoring | 40 successful checks, 17 failures, 3 changed sources reviewed; 14 failures were unavailable PDF conversion |
| Editorial review | Existing event dates and enrollment periods unchanged; no newly confirmed grade-5 date; missing times and municipal deadlines preserved as unknown |

This refresh updates verification dates and calendar revisions. Source changes at Martino-Katharineum were formatting changes; its official calendar links and the city overview retain the same 2027 dates and times. The RHS month-navigation URL returned HTTP 403, so the possible March evening remains unconfirmed. Full research scope and limitations are recorded in research.md.

## Earlier verification on 27 December 2026

| Check | Result |
| --- | --- |
| Locked dependency installation | Passed on Node.js 24 |
| JSON validation and release validation | Passed: 28 schools, 17 event slots, 4 enrollment periods |
| Astro and TypeScript | Passed with zero errors, warnings or hints |
| Static production build | Passed: 33 HTML pages and 18 ICS files |
| Existing Playwright suite | 22 tests passed across desktop Chromium and Pixel 7 emulation, including the new CJD Oberschule in the other-schools filter |
| Source monitoring | Full existing-source run: 37 successful checks, 16 failures, nine changed sources reviewed. Targeted new-source run: all three HTML sources succeeded; two linked Lessing PDF conversions failed because pdftotext is unavailable |
| Calendar output | All 17 confirmed event slots included; stable existing UIDs and incremented revisions; new events retain unknown end times |

School dates and enrollment details edited in this update were verified from official HTML pages. The new private planned school's source link is labelled as the provider's planning information. No unverified enrollment period was inferred for the CJD Oberschule, and the general municipal deadlines remain unknown. The source-monitor limitations are documented in research.md.

## Earlier verification on 12 December 2026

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
