import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepareData } from "../lib/data.mjs";
import { dashboard } from "../lib/dashboard.mjs";
import { dashboardResponse } from "../lib/api.mjs";
const row = (changes = {}) => ({
  date: "2025-02-01",
  service: "new-api",
  region: "west",
  requests: 100,
  errors: 2,
  p95_ms: 10,
  cost_usd: 1,
  ...changes,
});
const params = (value) => new URLSearchParams(value);
const supplied = prepareData(
  JSON.parse(readFileSync(new URL("../service-usage.json", import.meta.url))),
);

test("default range and filters derive from a replacement dataset", () => {
  const result = dashboard(prepareData([row(), row({ date: "2025-02-12" })]));
  assert.equal(result.filters.from, "2025-02-06");
  assert.equal(result.filters.to, "2025-02-12");
  assert.deepEqual(result.meta.services, ["new-api"]);
});

test("rate uses totals, and zero or absent traffic has an unavailable rate", () => {
  const result = dashboard(
    prepareData([
      row({ requests: 10, errors: 5 }),
      row({ service: "busy", requests: 1000, errors: 0 }),
    ]),
  );
  assert.equal(result.summary.errorRate, 500 / 1010);
  assert.equal(
    dashboard(prepareData([row({ requests: 0, errors: 0 })])).summary.errorRate,
    null,
  );
  assert.equal(dashboard(prepareData([])).summary.errorRate, null);
});

test("service and inclusive dates combine, search only narrows table", () => {
  const data = prepareData([
    row(),
    row({ date: "2025-02-02" }),
    row({ service: "other" }),
  ]);
  assert.equal(
    dashboard(
      data,
      params({ service: "new-api", from: "2025-02-01", to: "2025-02-01" }),
    ).summary.requests,
    100,
  );
  const filtered = dashboard(data, params({ q: " NEW-API " }));
  assert.equal(filtered.table.length, 1);
  assert.equal(filtered.summary.requests, 300);
  assert.equal(dashboard(data, params({ q: "absent" })).table.length, 0);
});

test("invalid and repeated parameters are rejected", () => {
  for (const query of [
    "from=2025-02-30",
    "from=",
    "service=unknown",
    "to=2020-01-01",
    "service=new-api&service=new-api",
    "unexpected=1",
  ]) {
    assert.throws(
      () => dashboard(prepareData([row()]), params(query)),
      RangeError,
    );
  }
});

test("snapshot opening totals and October 19 coverage match source", () => {
  const result = dashboard(supplied);
  assert.equal(result.summary.requests, 10454127);
  assert.equal(result.summary.errors, 62655);
  assert.equal(result.summary.errorRate.toFixed(2), "0.60");
  const partial = dashboard(
    supplied,
    params({ from: "2026-10-19", to: "2026-10-19" }),
  );
  assert.equal(partial.summary.observed, 6);
  assert.equal(partial.summary.expected, 8);
  assert.equal(partial.daily[0].complete, false);
});

test("HTTP handler returns real JSON, 400 for invalid filters, and 503 for failed sources", async () => {
  const good = await dashboardResponse(
    new Request("http://localhost/api/dashboard"),
    async () => supplied,
  );
  assert.equal(good.status, 200);
  assert.equal((await good.json()).summary.errors, 62655);
  const bad = await dashboardResponse(
    new Request("http://localhost/api/dashboard?from=nope"),
    async () => supplied,
  );
  assert.equal(bad.status, 400);
  const unavailable = await dashboardResponse(
    new Request("http://localhost/api/dashboard"),
    async () => {
      throw new Error("unreadable fixture");
    },
  );
  assert.equal(unavailable.status, 503);
});

test("missing history is counted separately from gaps inside the snapshot", () => {
  const result = dashboard(
    supplied,
    params({ from: "2026-10-01", to: "2026-10-30" }),
  );
  assert.equal(result.comparison.historyDays, 0);
  assert.equal(
    result.allServices.flatMap((row) => row.baselineMissing).length,
    0,
  );
  assert.equal(result.allServices.flatMap((row) => row.missing).length, 2);
  const partial = dashboard(
    supplied,
    params({ from: "2026-10-10", to: "2026-10-20" }),
  );
  assert.equal(partial.comparison.days, 11);
  assert.equal(partial.comparison.historyDays, 9);
  assert.equal(partial.findingStatus, "unavailable");
});

test("a reversed date range has an actionable API error", async () => {
  const response = await dashboardResponse(
    new Request("http://localhost/api/dashboard?from=2026-10-30&to=2026-10-01"),
    async () => supplied,
  );
  assert.equal(response.status, 400);
  assert.equal(
    (await response.json()).error,
    "End date must be on or after start date.",
  );
});
