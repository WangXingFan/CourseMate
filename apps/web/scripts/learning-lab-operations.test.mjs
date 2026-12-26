import assert from "node:assert/strict";
import { test } from "node:test";
import { observeOperation, operations } from "../features/learning/model/lab-operations.ts";

const readings = (id, ...args) => observeOperation(id, args).values;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.00001, `${actual} ≠ ${expected}`);

test("paired cursors, window energy and power use the selected conditions", () => {
  assert.deepEqual(readings("reverseSpan", 1, 0.5), [3, 1, 3]);
  assert.deepEqual(readings("energyWindows", 2), [1, 0.5, 1, 0.5]);
  assert.deepEqual(readings("energyWindows", 4), [1, 0.25, 2, 0.5]);
});

test("impulse limits, topology and separate shifts preserve the convolution identities", () => {
  close(readings("wideRise", 0.5)[2], 0.786939);
  close(readings("wideRise", 0.05)[2], 0.975412);
  close(readings("cascade", 0)[2], 2/Math.E);
  close(readings("cascade", 1)[2], 3/Math.E);
  assert.deepEqual(readings("convArea", 2, 1.5, 2), [3, 2, 3.75]);
  assert.deepEqual(readings("convArea", 2, 1.5, 4), [3, 2, 6]);
  assert.deepEqual(readings("factorDelays", 1.5, -0.5), [1.5, -0.5, 1]);
});

test("projections, band-limited inversion, modulation, circular wrap and gate resolution", () => {
  close(readings("projection", 1)[2], 2);
  close(readings("projection", 1)[3], 0.5);
  close(readings("projection", 3)[2], 0);
  close(readings("projection", 3)[3], 2.5);
  for (const b of [1, 3]) close(readings("inverseLow", b)[1], 2*Math.atan(b)/Math.PI);
  assert.deepEqual(readings("sidebands", 6), ["-8 · -6 · -4", "4 · 6 · 8"]);
  close(readings("linearError", 4)[1], 2);
  close(readings("linearError", 6)[2], 0);
  assert.equal(readings("gateSpectrum", 0.25)[1], 8);
  assert.equal(readings("gateSpectrum", 1)[1], 2);
  close(readings("gateSpectrum", 1)[2], 0);
});

test("Laplace shift and intersection exclude the common boundary", () => {
  assert.deepEqual(readings("poleShift", 3), ["2", "σ > 2"]);
  assert.deepEqual(readings("poleShift", -2), ["-3", "σ > -3"]);
  assert.equal(readings("rocStrip", -2, 1)[2], "-2 < σ < 1");
  for (const [r, l] of [[1, -2], [1, 1]]) assert.equal(readings("rocStrip", r, l)[2], "∅");
  for (const spec of Object.values(operations)) {
    for (const row of spec.trials) {
      for (const [i, value] of row.entries()) assert.ok(spec.controls[i][1].includes(value));
    }
  }
});
