import assert from "node:assert/strict";
import test from "node:test";
import { historyAxisLabel, historyChartData, historyTaskLabel } from "../features/teaching/model/history-charts.ts";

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

test("lab trend follows Chinese task numbers and keeps chart labels within the axis", () => {
  const titles = ["实验三实验报告", "实验一实验报告", "实验十实验报告", "实验二实验报告", "实验四实验报告"];
  const cohorts = [{ id: 1, name: "一班", term: "2025春", assessments: titles.map(title => ({ title, kind: "lab", expected: 1, submitted: 1, graded: 1, scoreSum: 80, distribution: [0, 0, 0, 1, 0] })) }];
  const { trends } = historyChartData(cohorts, "lab", "mean");
  assert.deepEqual(trends.map(p => historyTaskLabel(p.name)), ["实验一", "实验二", "实验三", "实验四", "实验十"]);
  assert.equal(historyAxisLabel("2025春 · 23人工智能2班", 20), "2025春 · 23人工智能2…");
});
