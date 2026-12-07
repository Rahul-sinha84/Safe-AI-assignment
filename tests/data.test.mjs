import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { prepareData } from "../lib/data.mjs";

export const observation = (changes = {}) => ({
  date: "2025-02-01",
  service: "alpha",
  region: "west",
  requests: 100,
  errors: 2,
  p95_ms: 45,
  cost_usd: 1.2,
  ...changes,
});

test("normalizes identifiers and removes duplicates without mutating input", () => {
  const original = observation({ service: " Alpha " });
  const result = prepareData([original, observation()]);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].requests, 100);
  assert.equal(original.service, " Alpha ");
  assert.equal(result.issues.filter((i) => i.code === "duplicate").length, 1);
});

test("excludes every variant of a conflict and retains record references", () => {
  const result = prepareData([
    observation(),
    observation({ errors: 3, service: "ALPHA" }),
  ]);
  assert.equal(result.rows.length, 0);
  assert.deepEqual(
    result.issues.find((i) => i.code === "conflict").records,
    [1, 2],
  );
  assert.equal(result.pairs.length, 1);
});

test("separate regions remain separate observations", () => {
  assert.equal(
    prepareData([observation(), observation({ region: "east" })]).rows.length,
    2,
  );
});

test("optional metric anomalies preserve valid traffic", () => {
  const result = prepareData([observation({ p95_ms: null, cost_usd: -20 })]);
  assert.equal(result.rows[0].requests, 100);
  assert.equal(result.rows[0].p95_ms, null);
  assert.equal(result.rows[0].cost_usd, null);
  assert.equal(result.issues.length, 2);
});

test("invalid counts and identities are excluded, zero counts are valid", () => {
  const invalid = [
    null,
    [],
    observation({ date: "2025-02-30" }),
    observation({ service: " " }),
    observation({ requests: "100" }),
    observation({ errors: 101 }),
    observation({ requests: -1 }),
    observation({ requests: Infinity }),
    observation({ errors: 0.5 }),
    observation({ requests: NaN }),
    observation({ requests: Number.MAX_SAFE_INTEGER + 1 }),
    observation({ errors: null }),
  ];
  for (const raw of invalid) {
    const result = prepareData([raw]);
    assert.equal(result.rows.length, 0);
    assert.equal(result.issues.length, 1);
  }
  assert.equal(
    prepareData([observation({ requests: 0, errors: 0 })]).rows.length,
    1,
  );
});

test("empty arrays are supported and wrong file shapes give actionable errors", () => {
  assert.deepEqual(prepareData([]).rows, []);
  assert.equal(prepareData([]).min, null);
  assert.throws(() => prepareData({}), /JSON array/);
});

test("supplied export has traceable duplicate, conflict, and optional metric anomalies", () => {
  const source = JSON.parse(
    readFileSync(new URL("../service-usage.json", import.meta.url)),
  );
  const data = prepareData(source);
  assert.equal(data.sourceCount, 241);
  assert.equal(data.rows.length, 238);
  assert.equal(data.services.length, 8);
  assert.equal(data.issues.filter((i) => i.code === "duplicate").length, 1);
  assert.equal(data.issues.filter((i) => i.code === "conflict").length, 1);
  assert.equal(
    data.issues.filter((i) => i.code === "unavailable-latency").length,
    2,
  );
  assert.equal(
    data.issues.filter((i) => i.code === "unavailable-cost").length,
    1,
  );
  assert.equal(data.rows.filter((r) => r.date === "2026-10-19").length, 6);
});


test("invalid date values remain reportable without reaching date formatters", () => {
  for (const date of ["unparseable", "2026-02-30", { value: "bad" }]) {
    const result = prepareData([observation({ date })]);
    assert.equal(result.rows.length, 0);
    assert.equal(result.issues[0].date, null);
    assert.deepEqual(result.issues[0].records, [1]);
  }
});
