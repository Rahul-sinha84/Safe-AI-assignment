import test from "node:test";
import assert from "node:assert/strict";
import { changeLabel } from "../lib/format.mjs";

test("tiny changes keep their direction without rounding to a signed zero", () => {
  assert.equal(changeLabel(0.001), "+<0.01 pp");
  assert.equal(changeLabel(-0.001), "−<0.01 pp");
  assert.equal(changeLabel(0), "0.00 pp");
  assert.equal(changeLabel(null), "Unavailable");
  assert.equal(changeLabel(1.85), "+1.85 pp");
});
