import assert from "node:assert/strict";
import test from "node:test";
import { historyChartData } from "../features/teaching/model/history-charts.ts";

test("historical charts align task names, preserve zero and missing scores, and weight by graded submissions", () => {
  const task = (title, graded, scoreSum, distribution = [0, 0, 0, 0, 0]) => ({ title, kind: "homework", expected: 10, submitted: 8, graded, scoreSum, distribution });
  const cohort = { id: 1, name: "一班", term: "2025秋", assessments: [task("作业10", 1, 0, [1, 0, 0, 0, 0]), task("作业2", 9, 900, [0, 0, 0, 0, 9]), task("作业1", 0, 0), { ...task("测验", 1, 100), kind: "quiz" }, { ...task("实验1", 2, 100), kind: "lab" }] };
  const second = { ...cohort, id: 2, name: "二班", assessments: [task("作业2", 1, 80, [0, 0, 0, 1, 0])] };
  const { trends, summaries } = historyChartData([cohort, second], "homework", "mean");
  assert.deepEqual(trends.map(p => p.name), ["作业1", "作业2", "作业10"]);
  assert.equal(trends[0].c1, null);
  assert.equal(trends[2].c1, 0);
  assert.equal(trends[2].c2, null);
  assert.equal(summaries[0].value, 90);
  assert.equal(historyChartData([cohort], "homework", "passRate").summaries[0].value, 90);
  assert.equal(historyChartData([cohort], "homework", "submissionRate").summaries[0].value, 80);
  assert.equal(historyChartData([cohort], "lab", "mean").summaries[0].value, 50);
});
