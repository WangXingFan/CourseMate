import assert from "node:assert/strict";
import { test } from "node:test";
import { groupGoals, percentage } from "../features/learning/model/goal-scores.ts";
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

test("goal reports preserve multiline labels and escape spreadsheet formulas", () => {
  assert.equal(goalCSV([["=2+2", 'a,"b"\nc', 0.3]]), "\uFEFF\"'=2+2\",\"a,\"\"b\"\"\nc\",0.3");
});
