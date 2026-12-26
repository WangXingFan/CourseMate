import assert from "node:assert/strict";
import { test } from "node:test";
import { groupGoals, percent, percentage } from "../features/learning/model/goal-scores.ts";
import { goalCSV } from "../features/exports/model/goal-csv.ts";

test("objective rollups use points earned and keep uncovered groups blank", () => {
  const weights = { knowledge: 30, skill: 50, quality: 20 };
  const points = ["point:1.3.1", "point:1.3.2"].map((id) => ({ id, title: id, chapter: "1" }));
  const evidence = ["knowledge", "skill", "skill", "quality"].map((goal, i) => ({
    goal, stage: "lab", questionId: `L1-1-exam-${i}`, pointId: points[i % 2].id,
    earned: [1, 2, 1, 0][i], possible: [1, 4, 1, 1][i],
  }));
  for (const group of ["chapter", "section", "lab"]) {
    const first = groupGoals(group, points, evidence, weights)[0];
    assert.equal(first.overall, 60);
    assert.equal(percentage(first.scores[1]), 60);
  }
  assert.equal(groupGoals("point", points, evidence, weights)[0].overall, null);
  assert.equal(groupGoals("stage", points, evidence, weights)[4].overall, 60);
});

test("impulse attainment distinguishes missing lab work, wrong answers and an unassessed objective", () => {
  const weights = { knowledge: 30, skill: 50, quality: 20 };
  const pointId = "point:1.3.2";
  const points = [{ id: pointId, title: "冲激函数", chapter: "1" }];
  const lab = [
    { goal: "knowledge", earned: 3, possible: 3 },
    { goal: "skill", earned: 0, possible: 4 },
    { goal: "skill", earned: 0, possible: 3, missing: true },
  ].map((row) => ({ ...row, pointId }));
  const [point] = groupGoals("point", points, lab, weights);
  assert.deepEqual(point.scores.map((s) => [s.earned, s.possible]), [[3, 3], [0, 7], [0, 0]]);
  assert.deepEqual(point.scores.map((s) => percent(percentage(s))), ["100%", "0%", "—"]);
  assert.equal(percent(point.overall, "尚未评价"), "尚未评价");

  const complete = ["knowledge", "skill", "quality"].map((goal, i) => ({
    goal, pointId, earned: [8, 6, 9][i], possible: 10,
  }));
  assert.equal(groupGoals("point", points, complete, weights)[0].overall, 72);
});

test("goal reports preserve multiline labels and escape spreadsheet formulas", () => {
  assert.equal(goalCSV([["=2+2", 'a,"b"\nc', 0.3]]), "\uFEFF\"'=2+2\",\"a,\"\"b\"\"\nc\",0.3");
});
