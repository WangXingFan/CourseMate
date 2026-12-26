import assert from "node:assert/strict";
import { test } from "node:test";
import { pairedChange, teachingAnalysis } from "../features/learning/model/teaching-report.ts";

test("weakness uses submitted marks per objective, keeps missed work and absent grading evidence separate", () => {
  const base = { pointId: "point:1.1.1", goal: "skill", questionId: "q1", possible: 10, earned: 3, missing: false };
  const missing = { ...base, questionId: "q2", earned: 0, missing: true };
  const result = teachingAnalysis({
    points: [{ number: "1.1.1" }, { number: "1.1.2" }, { number: "1.1.3" }],
    students: [
      { username: "a", evidence: [base, { ...base, questionId: "q3", goal: "knowledge", earned: 6 }, missing] },
      { username: "b", evidence: [base, { ...missing, pointId: "point:1.1.2" }] },
      { username: "c", evidence: [missing] },
      { username: "d", evidence: [] },
    ],
  });
  assert.equal(result.graded, 3);
  assert.equal(result.submitted, 2);
  assert.equal(result.missing, 3);
  assert.equal(result.lost, 3);
  assert.equal(result.uncovered[0].point.number, "1.1.3");
  assert.deepEqual(result.weak.map(({ objective, question, rate }) => [objective.goal, question, rate]), [["skill", "q1", 30]]);
  assert.deepEqual([...result.assessed[1].students], ["b"]);
});

test("practice changes require paired scores and preserve zero baselines and negative changes", () => {
  assert.equal(pairedChange({ paired: 0, beforeRate: 0, afterRate: 0 }), null);
  assert.equal(pairedChange({ paired: 2, beforeRate: 0, afterRate: 50 }), "+50");
  assert.equal(pairedChange({ paired: 3, beforeRate: 100 / 3, afterRate: 0 }), "-33.33");
  assert.equal(pairedChange({ paired: 1, beforeRate: 90, afterRate: 90 }), "0");
});
