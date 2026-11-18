import assert from "node:assert/strict";
import test from "node:test";
import { labPaperAnswers } from "../features/learning/model/lab-paper-answers.ts";

test("checkpoint retries keep only answers belonging to the displayed paper", () => {
  const fields = [{ id: "outputHeight", kind: "number" }, { id: "scaling", kind: "choice", options: [{ id: "counterexample" }] }];
  const old = { alpha: "1", beta: "1", difference: "0" };
  assert.deepEqual(labPaperAnswers(fields, old), {});
  assert.deepEqual(labPaperAnswers(fields, { ...old, outputHeight: "4", scaling: "old-choice" }), { outputHeight: "4" });
  assert.deepEqual(labPaperAnswers(fields, { ...old, outputHeight: "4", scaling: "counterexample" }), { outputHeight: "4", scaling: "counterexample" });
});
