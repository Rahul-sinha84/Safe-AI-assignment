import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepareData } from "../lib/data.mjs";
import { dashboard } from "../lib/dashboard.mjs";
function fixture(currentErrors = 15) {
  return prepareData([
    {
      date: "2024-06-01",
      service: "comet",
      region: "south",
      requests: 1000,
      errors: 10,
    },
    {
      date: "2024-06-02",
      service: "comet",
      region: "south",
      requests: 1000,
      errors: currentErrors,
    },
  ]);
}
const oneDay = new URLSearchParams({ from: "2024-06-02", to: "2024-06-02" });

test("a new service on new dates is flagged at the exact threshold", () => {
  const result = dashboard(fixture(), oneDay);
  assert.equal(result.finding.service, "comet");
  assert.equal(result.finding.change, 0.5);
  assert.equal(result.finding.shareOfFleetErrors, 100);
});

test("small increases and improvements produce no finding", () => {
  for (const errors of [14, 10, 0]) {
    const result = dashboard(fixture(errors), oneDay);
    assert.equal(result.finding, null);
    assert.equal(result.findingStatus, "quiet");
  }
});

test("incomplete history and zero traffic have explicit comparison states", () => {
  assert.equal(dashboard(fixture()).findingStatus, "unavailable");
  const source = fixture().rows;
  source[1] = { ...source[1], requests: 0, errors: 0 };
  assert.equal(
    dashboard(prepareData(source), oneDay).findingStatus,
    "no-traffic",
  );
  assert.equal(dashboard(prepareData([])).findingStatus, "no-data");
  source[0] = { ...source[0], requests: 0, errors: 0 };
  source[1] = { ...source[1], requests: 100, errors: 10 };
  assert.equal(
    dashboard(prepareData(source), oneDay).findingStatus,
    "unavailable",
  );
});

test("missing region observations make a service ineligible", () => {
  const source = [
    ...fixture(100).rows,
    { ...fixture().rows[0], region: "north" },
  ];
  const result = dashboard(prepareData(source), oneDay);
  assert.equal(result.finding, null);
  assert.equal(result.allServices[0].missing.length, 1);
});

test("ties use error impact and then service name consistently", () => {
  const base = fixture().rows;
  const source = [
    ...base.map((r) => ({ ...r, service: "zebra" })),
    ...base.map((r) => ({ ...r, service: "aster" })),
  ];
  assert.equal(dashboard(prepareData(source), oneDay).finding.service, "aster");
});

test("supplied Search finding is computed from counts and has complete supporting periods", () => {
  const data = prepareData(
    JSON.parse(readFileSync(new URL("../service-usage.json", import.meta.url))),
  );
  const result = dashboard(data);
  assert.equal(result.finding.service, "search");
  assert.equal(result.finding.errors, 42156);
  assert.equal(result.finding.errorRate.toFixed(2), "2.70");
  assert.equal(result.finding.baseline.errorRate.toFixed(2), "0.84");
  assert.equal(result.finding.shareOfFleetErrors.toFixed(1), "67.3");
  assert.equal(result.finding.complete, true);
  assert.equal(result.finding.baseline.complete, true);
  const payment = result.allServices.find((r) => r.service === "payments-api");
  assert.equal(payment.change, null);
  assert.equal(payment.baselineMissing[0].date, "2026-10-19");
});

test("a mathematically exact threshold survives floating-point rounding", () => {
  const source = fixture(7).rows;
  source[0].errors = 2;
  assert.equal(dashboard(prepareData(source), oneDay).finding.service, "comet");
});
