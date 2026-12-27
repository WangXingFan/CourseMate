import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../features/classrooms/model/homework-analysis.ts", import.meta.url), "utf8");
const { analyzeHomework, mostMissed } = await import(
  `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`
);

const homework = { total: 20, questions: [
  { id: "a", kind: "single", options: ["one", "two"] },
  { id: "b", kind: "blank", blankCount: 2, options: null },
] };
const students = ["1", "2", "3", "4"].map((id) => ({ id }));
function paper(studentId, score, answers, correct) {
  return { studentId, score, answers, results: [
    { questionId: "b", correct: correct.slice(1), score: correct.slice(1).filter(Boolean).length * 5 },
    { questionId: "a", correct: [correct[0]], score: correct[0] ? 10 : 0 },
  ] };
}

test("only current submissions count, with adjusted totals and original per-question grades", () => {
  const submissions = [
    paper("1", 18, [["0"], ["5", ""]], [true, true, false]),
    paper("2", 12, [["1"], ["0", "2"]], [false, false, true]),
    paper("3", 0, [[" "], ["", ""]], [false, false, false]),
    paper("former", 20, [["0"], ["5", "2"]], [true, true, true]),
  ];
  const result = analyzeHomework({ homework, students, submissions });
  assert.equal(result.submitted, 3);
  assert.equal(result.expected, 4);
  assert.equal(result.average, 50);
  assert.deepEqual(result.bands.map((band) => band.count), [1, 0, 0, 1, 1]);
  const [choice, fill] = result.questions;
  assert.deepEqual(choice.options, [1, 1]);
  assert.equal(choice.accuracy.toFixed(1), "33.3");
  assert.equal(choice.groups.incorrect[0].studentId, "2");
  assert.equal(choice.groups.unanswered[0].studentId, "3");
  assert.equal(fill.average, 10 / 3);
  assert.equal(fill.accuracy, 0);
  assert.deepEqual(fill.blanks, [{ correct: 1, unanswered: 1 }, { correct: 1, unanswered: 2 }]);
  assert.deepEqual(mostMissed(result.questions).map((q) => q.number), [2, 1]);
  assert.equal(result.questions[0].number, 1);
});

test("empty reports and missing grading records do not invent scores or incorrect answers", () => {
  const empty = analyzeHomework({ homework, students, submissions: [] });
  assert.equal(empty.average, null);
  assert.equal(empty.questions[0].accuracy, null);
  const missing = analyzeHomework({ homework, students, submissions: [{ studentId: "1", score: 16, results: [] }] });
  assert.equal(missing.bands[1].count, 1);
  assert.equal(missing.questions[0].count, 0);
  assert.equal(missing.questions[0].average, null);
});
