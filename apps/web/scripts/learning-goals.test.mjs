import assert from "node:assert/strict";
import { test } from "node:test";
import { groupGoals, percent, percentage, studentsByGoal } from "../features/learning/model/goal-scores.ts";
import { rankRemediationQuestions, relatedGoalPractice } from "../features/classrooms/model/remediation-questions.ts";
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

test("follow-up separates missing items from low scores on submitted work within one objective", () => {
  const pointId = "point:1.3.2";
  const answer = { pointId, goal: "skill", earned: 3, possible: 5, missing: false };
  const missing = { ...answer, earned: 0, missing: true };
  const wrong = { ...answer, earned: 0 };
  const students = [
    { id: "no-score", goalEvidence: [{ ...wrong, goal: "quality" }, { ...answer, pointId: "point:1.3.1" }] },
    { id: "absent", goalEvidence: [missing] },
    { id: "mixed", goalEvidence: [missing, wrong] },
    { id: "passing", goalEvidence: [missing, answer] },
    { id: "low", goalEvidence: [answer, wrong] },
  ];
  const groups = studentsByGoal(students, pointId, "skill");
  assert.deepEqual(groups.unassessed.map((row) => row.student.id), ["no-score"]);
  assert.deepEqual(groups.missing.map((row) => row.student.id), ["absent", "mixed", "passing"]);
  assert.deepEqual(groups.weak.map((row) => [row.student.id, row.submittedRate]), [["mixed", 0], ["low", 30]]);
  assert.equal(groups.missing[2].submittedRate, 60);
});

test("targeted drafts prefer different question families and leave repeats for explicit selection", () => {
  const questions = ["sp:point:1.3.2:scale", "scale-v1", "scale-v2", "kp-1.3.2-1", "kp-1.3.2-2", "drill-1.3.2-1"].map((id) => ({ id }));
  const ranked = rankRemediationQuestions(questions, ["scale"]);
  assert.deepEqual(ranked.selected, ["kp-1.3.2-1", "drill-1.3.2-1", "scale-v1"]);
  assert.deepEqual(ranked.repeats, [questions[0].id]);
  assert.deepEqual(rankRemediationQuestions(questions, questions.map((q) => q.id)).selected, []);
});

test("paired reports link only published targeted practice created after the retest for the same point and goal", () => {
  const questions = (pointId, goal) => [{ alignment: { pointId, goal } }];
  const quiz = { questions: questions("point:1.3.2", "skill") };
  const report = { quiz, comparison: { afterId: "post", afterStatus: "closed" } };
  const post = { id: "post", closedAt: "2026-09-02T14:00:00Z" };
  const practice = { ...quiz, id: "practice", purpose: "remediation", hasGoalBaseline: true, status: "open", createdAt: "2026-09-03T00:00:00+08:00" };
  const quizzes = [
    post, practice, { ...practice, status: "draft" }, { ...practice, hasGoalBaseline: false },
    { ...practice, createdAt: "2026-09-02T21:00:00+08:00" },
    { ...practice, questions: questions("point:1.3.1", "skill") },
    { ...practice, questions: questions("point:1.3.2", "quality") },
  ];
  assert.deepEqual(relatedGoalPractice(report, quizzes), [practice]);
  assert.deepEqual(relatedGoalPractice({ ...report, comparison: { afterId: "post", afterStatus: "open" } }, quizzes), []);
});
