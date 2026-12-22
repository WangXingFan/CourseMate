import assert from "node:assert/strict";
import test from "node:test";
import { firstOrderPlotAnswers, labPaperAnswers, laplacePlotAnswers } from "../features/learning/model/lab-paper-answers.ts";
import { createVirtualLabEngine } from "../public/vendor/signal-lab/core.mjs";

test("L3-1 checkpoint previews plot the submitted coefficients and normalize time only for the plot", () => {
  const engine = createVirtualLabEngine();
  const answers = { c: "6/2", b: "0", d1: "1000 ms", d2: "3秒" };
  const preview = laplacePlotAnswers(answers);
  assert.deepEqual(preview, { coefficient: "3", denShift: "0", delay1: "1", delay2: "3" });
  const params = { ...engine.defaults("L3-1"), mode: "delayed", A: 3, start: 1, T: 2 };
  const [original, inverse] = engine.scene("L3-1", params, preview).plots[0].series;
  assert.deepEqual(inverse.points, original.points);
  assert.equal(answers.d1, "1000 ms");
  assert.equal(laplacePlotAnswers({ d2: "1/0" }).delay2, "");
});

test("L3-2 checkpoint plots use each initial value's own fields", () => {
  const engine = createVirtualLabEngine();
  const values = { b0: "0", C: "1", D: "−1", b01: "1/2", D1: "-0.5", b02: "2", D2: "1" };
  for (const initial of ["0", "0.5", "2"]) {
    const scene = engine.scene("L3-2", { initial, measureTime: 1 }, firstOrderPlotAnswers(values, initial));
    assert.equal(scene.plots[0].series.length, 2);
    assert.ok(scene.answerFeedback.every((item) => item.status === "correct"));
  }
});

test("checkpoint retries keep only answers belonging to the displayed paper", () => {
  const fields = [{ id: "outputHeight", kind: "number" }, { id: "scaling", kind: "choice", options: [{ id: "counterexample" }] }];
  const old = { alpha: "1", beta: "1", difference: "0" };
  assert.deepEqual(labPaperAnswers(fields, old), {});
  assert.deepEqual(labPaperAnswers(fields, { ...old, outputHeight: "4", scaling: "old-choice" }), { outputHeight: "4" });
  assert.deepEqual(labPaperAnswers(fields, { ...old, outputHeight: "4", scaling: "counterexample" }), { outputHeight: "4", scaling: "counterexample" });
});
