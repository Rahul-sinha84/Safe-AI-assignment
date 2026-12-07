# Service operations

A morning dashboard for reviewing a daily service-usage snapshot. It highlights the strongest eligible increase in error rate and lets an operations lead inspect its daily evidence.

[Open the live dashboard](https://safe-ai-assignment-ten.vercel.app/)

## Run

Requires Node.js 22.12 or later and npm.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000). The first run installs the locked dependencies and starts Next.js. It requires npm registry access. Later runs use the installed dependencies. The page and JSON API run in the same application.

```sh
npm test
npm run build
npm run serve
```

`npm start` runs the development server for easy local review. `npm run build` followed by `npm run serve` runs the production version. Pass `-- --port 3002` to either server command to choose another port.

## A one-minute walkthrough

1. Open the overview. The supplied file opens on October 24–30, 2026, with **10,454,127 requests**, **62,655 errors**, and a **0.60% error rate**.
2. Select **Inspect search**. Its **42,156 errors** and **2.70% error rate** explain the priority. Focus or hover October 30 to inspect **9,911 failures out of 276,439 requests**, or **3.59%**.
3. Select **Reset filters**, then set both dates to October 19 and apply. Only **6 of 8 expected service-region observations** are usable. Expand **Data notes** to see the missing identities and conflicting source records.
4. Reset. Search for `PAY` in **Search services**. The table narrows while fleet totals keep their scope. Select a service in the table to focus the whole dashboard.
5. Select the full month. The app explains that it lacks the prior month needed for a complete comparison.

After successful updates, Apply and Reset move to the refreshed overview. Inspect and service-table selections move to the selected service’s daily chart. Selecting a chart day brings its exact counts into view. Navigation respects reduced-motion preferences, and failed requests retain their intended destination when retried.

Applied service and date filters are saved in the page URL. Refresh, shared links, and browser Back/Forward restore the selected view. Edited controls show an unapplied-change indicator and are disabled while a request is loading. Date-order errors point to the end-date field. All services actions beside the chart and table clear the selected service while keeping the dates.

Data notes group unavailable observations by service and period. History outside the supplied snapshot is explained once. On mobile, the table puts errors and error rate before requests, keeps service names visible during horizontal scrolling, and indicates that more columns are available.

Quick ranges select the latest 7 days, latest 14 days, or full snapshot, using the file's date bounds. The service table can be sorted by error-rate increase, failed requests, or error rate. Sorting affects the table while the morning finding continues to use its documented comparison rule.

On desktop, the navigation rail jumps directly to the overview, daily trend, services, or data notes. The opening finding shows the previous and selected error rates beside the period totals. Smaller screens use a stacked layout with the same controls.

![Morning overview](docs/dashboard-desktop.png)

## What the numbers mean

Requests and errors sum the usable observations in the inclusive selected dates. Error rate is `100 × sum(errors) / sum(requests)`. Zero traffic has an unavailable rate. Partial coverage is displayed beside observed totals. Missing observations appear as chart gaps, and every chart value is also available in a daily table.

The morning finding compares each service's selected period with the immediately preceding period of the same length. A service is eligible only when every expected service-region day is present and both periods have positive traffic. The largest increase of at least **0.50 percentage points** is highlighted. Ties use error count, then service name. This is an explicit review threshold. The file alone cannot establish the cause of a regression.

The opening Search comparison is **0.84% → 2.70%**, approximately **+1.85 percentage points**. Search contributed **67.3%** of the period's fleet errors. Services with incomplete baseline coverage remain in the table with an explanation of why their change is unavailable.

## Input and data handling

The original `service-usage.json` stays unchanged. Replace that file with another JSON array using the same fields to review a different snapshot. Services, regions, dates, filters, metrics, and findings derive from the input. The server reads the file for each request, so reloading the dashboard reflects a local replacement.

| Field | Expected value |
| --- | --- |
| `date` | Real UTC calendar date in `YYYY-MM-DD` format |
| `service`, `region` | Nonempty strings, trimmed and lowercased for identity matching |
| `requests`, `errors` | Nonnegative safe integers, with errors no greater than requests |
| `p95_ms`, `cost_usd` | Optional finite nonnegative numbers. Missing or invalid values are flagged while valid traffic stays usable. |

One observation identity is the normalized service, region, and date. Matching measurements for that identity count once. Different measurements sharing an identity create a conflict, and all variants are excluded. Data notes retain one-based source-record references for tracing each decision.

| Supplied issue | Treatment |
| --- | --- |
| Identical payments observation on October 12 | Count once. |
| Conflicting `payments-api` and `Payments-API` readings on October 19 | Normalize identity, flag the conflicting measurements, and exclude both. The source does not establish which reading belongs to which service. |
| Missing confirmed `web-gateway` reading on October 19 | Show missing coverage. Combined with the excluded payments observation, the day has six usable services. |
| Missing latency for media-resize on October 5 and auth-api on October 15 | Preserve traffic and flag unavailable latency. |
| Search cost of −130.28 on October 9 | Flag the unexplained adjustment and mark cost unavailable. Preserve traffic. The dashboard focuses on reliability metrics. |

The 241 source rows produce **238 usable observations**. Daily reporting for every discovered service-region pair is an assumption for this export. A replacement export with service launches, retirements, or intermittent reporting needs a reporting schedule to establish expected coverage. Invalid individual records are reported. An unreadable file or invalid top-level JSON shape produces an actionable load error.

## Architecture and API

- `lib/data.mjs` validates and prepares observations, with an issue log.
- `lib/dashboard.mjs` applies filters and calculates totals, daily evidence, coverage, and findings.
- `lib/source.mjs` reads the snapshot on the server.
- `lib/api.mjs` handles JSON responses and filter/load errors.
- `app/page.js` renders initial data using the same calculation path as the API.
- `app/board.js` handles React interactions and cancels superseded requests.

`GET /api/dashboard` accepts optional `service`, `from`, `to`, and `q` parameters. Dates are inclusive. `q` performs case-insensitive service-name table search. The other filters apply to all results. The response contains available filters, summary, daily series, service rows, quality notes, comparison metadata, and the finding. Duplicate or unknown parameters and invalid ranges return HTTP 400. Source failures return HTTP 503.

Example request for the supplied snapshot:

```text
/api/dashboard?service=search&from=2026-10-24&to=2026-10-30
```

## Verification

`npm test` uses Node's built-in test runner. Tests cover normalized duplicates, conflicting records, invalid counts and dates, optional metric anomalies, multiple regions, empty input, weighted rates, zero traffic, inclusive filters, API error statuses, coverage, regression eligibility, threshold boundaries, and deterministic ties. A synthetic dataset changes both names and dates so the finding must be calculated.

`tests/browser.py` exercises the running app with Python Playwright. It covers drill-down, exact daily values, unavailable baselines, filters, search, reset, incomplete data, keyboard chart focus, simulated network failure/retry, mobile overflow, and browser exceptions. It captures screenshots in the system temporary directory.

For optional browser verification, install Python Playwright in an isolated environment and its Chromium browser, start the app, then run the script:

```sh
python3 -m venv /tmp/service-browser
/tmp/service-browser/bin/pip install playwright
/tmp/service-browser/bin/python -m playwright install chromium
/tmp/service-browser/bin/python tests/browser.py
```

Set `BASE_URL` to target a different running server. Unit/API tests and browser checks passed during development. The production build and the same browser journey were also checked.

Run `tests/navigation.py` with the same Python environment to verify scroll destinations, keyboard focus, reduced motion, and retry behavior on desktop and mobile.

`tests/usability.py` verifies pending controls, unapplied edits, inline validation, grouped notes, service switching, and mobile column visibility. `tests/history.py` verifies service/date URLs, refresh, shared views, browser history, and invalid-link recovery.

`tests/mobile-filters.py` checks native date-control bounds, nonoverlapping filter rows, touch targets, and Apply/Reset at five mobile widths in Chromium and WebKit. Install WebKit with `python -m playwright install webkit` in the same test environment before running it.

## Coding agent use

Codex implemented the Next.js page, API, validation, and tests, then exercised the running dashboard and API. Verification led to clearer coverage explanations, improved mobile layout, and a regression test for floating-point rounding at the comparison threshold.

## With more time

Add stable source observation identifiers and a correction feed. That would resolve conflicting readings using provenance and replace inferred coverage with a reporting contract.
