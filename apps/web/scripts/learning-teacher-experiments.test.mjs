import assert from "node:assert/strict";
import test from "node:test";
import { labStudentProgress, summarizeLabReport } from "../features/learning/model/teacher-lab-report.ts";
import { formatLabTime, questionRows, summarizeLabActivity } from "../features/learning/model/lab-activity.ts";

const timestamp = "2026-11-05T10:00:00Z";
function grade(submitted, score, started = submitted) {
  return { total: score, tasks: Array.from({ length: 4 }, (_, i) => ({
    id: `L1-${i + 1}`, total: i < submitted ? score / submitted : 0,
    attempts: i < started ? [{ submittedAt: i < submitted ? timestamp : null, result: i < submitted ? { score: 20 } : null }] : [],
    checkpoints: [], corrections: [],
  })) };
}

test("teacher reports distinguish unstarted, partial and fully submitted labs", () => {
  assert.equal(labStudentProgress(grade(0, 0)).status, "notStarted");
  assert.equal(labStudentProgress(grade(0, 0, 1)).status, "inProgress");
  assert.equal(labStudentProgress(grade(2, 40)).submitted, 2);
  assert.equal(labStudentProgress(grade(4, 80)).status, "completed");
  assert.equal(labStudentProgress(grade(4, 80)).latest, timestamp);
  const operation = grade(0, 5); operation.tasks[0].checkpoints = [{ result: { score: 5 } }];
  assert.equal(labStudentProgress(operation).status, "inProgress");
});

test("resetting a draft does not change the last graded submission date", () => {
  const paper = grade(0, 0);
  paper.tasks[0].attempts.push({ submittedAt: "2026-12-12T12:00:00Z", reset: true });
  assert.equal(labStudentProgress(paper).latest, null);
  paper.tasks[1].attempts.push({ submittedAt: timestamp, result: { score: 0 } });
  assert.equal(labStudentProgress(paper).latest, timestamp);
});

function timedStudent(id, seconds) {
  const record = grade(4, 100);
  for (const task of record.tasks) {
    const attempt = task.attempts[0];
    attempt.startedAt = new Date(Date.parse(timestamp) - seconds * 1000).toISOString();
    attempt.paper = { fields: [{ id: "a", label: "A", kind: "number" }] };
    attempt.result.fields = [{ id: "a", correct: true }];
    attempt.answers = { a: "1.5" };
  }
  return { id, grade: record };
}

test("historical times use one valid first submission per task without inventing interaction data", () => {
  const students = Array.from({ length: 10 }, (_, i) => timedStudent(i, i === 0 ? 10 : 120));
  const attempts = students[0].grade.tasks[0].attempts;
  attempts.unshift({ ...attempts[0], disqualified: true }, { ...attempts[0], reset: true });
  attempts.push({ ...attempts[2], startedAt: timestamp });
  const stats = summarizeLabActivity({ students });
  assert.deepEqual([...stats.tasks[0].fields.values()], [{ label: "A", correct: 10, count: 10 }]);
  assert.equal(stats.tasks[0].median, 120000);
  assert.equal(stats.rows[0].samples, 0);
  assert.equal(stats.rows[0].total, 40000);
  assert.deepEqual(stats.rows[0].ranks, [1, 1, 1, 1]);
  assert.equal(stats.reviewCount, 1);
  assert.equal(formatLabTime(stats.average), "07:16");
  assert.equal(summarizeLabActivity({ students: students.slice(0, 9) }).reviewCount, 0);
  delete students[0].grade.tasks[1].attempts[0].startedAt;
  assert.equal(summarizeLabActivity({ students }).rows[0].total, null);
});

test("speed ranks start at one, share ties and omit absent times", () => {
  const students = [24, 9, 9, 60].map((seconds, id) => timedStudent(id, seconds));
  students[3].grade.tasks[3].attempts = [];
  const { rows } = summarizeLabActivity({ students });
  assert.deepEqual(rows.map((row) => row.ranks[0]), [3, 1, 1, 4]);
  assert.deepEqual(rows.map((row) => row.totalRank), [3, 1, 1, null]);
  assert.equal(rows[3].ranks[3], null);
});

test("question timings preserve gaps and review signals never change scores", () => {
  const student = timedStudent(1, 60);
  const first = student.grade.tasks[0].attempts[0];
  first.paper.fields.push({ id: "b" }, { id: "c" });
  const interaction = { inputCount: 1, saveDelayMs: 210, untrusted: false, webDriver: false };
  first.questionActivity = [
    { fieldId: "a", firstSavedAt: "2026-11-05T09:59:04Z", interaction },
    { fieldId: "c", firstSavedAt: "2026-11-05T09:59:40Z" },
  ];
  assert.deepEqual(questionRows(first).map((row) => row.elapsed), [4000, null, null]);
  const summary = () => summarizeLabActivity({ students: [student] });
  assert.equal(summary().reviewCount, 0);
  interaction.webDriver = true;
  assert.equal(summary().reviewCount, 1);
  interaction.webDriver = false;
  for (const task of student.grade.tasks.slice(1, 3)) task.attempts[0].questionActivity = first.questionActivity;
  assert.equal(summary().rows[0].rapid, 3);
  assert.equal(summary().reviewCount, 1);
  assert.equal(student.grade.total, 100);
});

test("the latest oral review follows teacher time across tasks without clearing signals or changing grades", () => {
  const student = timedStudent(1, 80);
  const first = student.grade.tasks[0].attempts[0];
  first.questionActivity = [{ fieldId: "a", interaction: { webDriver: true } }];
  first.oralReviews = [{ at: "2026-11-05T10:30:00Z", outcome: "passed" }];
  student.grade.tasks[2].attempts[0].oralReviews = [{ at: "2026-11-05T10:10:00Z", outcome: "partial" }];
  const [row] = summarizeLabActivity({ students: [student] }).rows;
  assert.equal(row.lastReview.outcome, "passed");
  assert.equal(row.review, true);
  assert.equal(row.student.grade.total, 100);
});

test("class averages include current scores while completed averages and bands exclude unfinished work", () => {
  const report = { students: [grade(4, 85), grade(4, 60), grade(1, 20), grade(0, 0)].map((grade, i) => ({ id: String(i), grade })) };
  const stats = summarizeLabReport(report);
  assert.equal(stats.completed, 2);
  assert.equal(stats.submitted, 3);
  assert.equal(stats.completionRate, 50);
  assert.equal(stats.completedAverage, 72.5);
  assert.equal(stats.classAverage, 41.25);
  assert.deepEqual(stats.distribution, [0, 1, 0, 1, 0]);
  const empty = summarizeLabReport({ students: [] });
  assert.equal(empty.completedAverage, null);
  assert.equal(empty.classAverage, null);
  assert.equal(empty.completionRate, null);
});
