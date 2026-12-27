import assert from "node:assert/strict";
import { test } from "node:test";
import { archivedSurveyOutcomes, surveyOutcomeAnalysis, surveyOutcomeCSV } from "../features/classrooms/model/survey-outcomes.ts";

const diagnostic = { questionId: "check", correctIndex: 1, unsureIndex: 4 };
const item = (id, earned, missing = false, at = "2026-12-02") => ({
  pointId: "point:1.3.2", questionId: id, stage: "in_class", goal: "skill",
  earned, possible: 1, missing, at,
});
function member(id, earned, evidence = []) {
  return { id, name: id, username: id, evidence, attainment: {
    scores: earned == null ? [] : [{ goal: "skill", earned, possible: 1 }], overall: null,
  } };
}
const survey = (rows) => ({
  form: { id: "entry-v1" }, diagnostics: [diagnostic],
  students: rows.map(([id, choice]) => ({
    student: { id, username: id, displayName: id },
    submission: choice == null ? undefined : { submittedAt: "2026-09-01", answers: { check: { choices: [choice] } } },
  })),
});

test("cohorts match stable IDs, retain zeros and distinguish missing work from unassessed results", () => {
  const result = surveyOutcomeAnalysis(survey([["a", 1], ["b", 4], ["c", null], ["d", 0]]), {
    members: [
      member("a", 0, [item("test", 0)]), member("b", 0, [item("test", 0, true)]),
      member("c", 1, [item("test", 1)]), member("d", null),
    ],
  });
  assert.equal(result.paired, 2);
  assert.equal(result.noBaseline, 1);
  assert.equal(result.noOutcome, 1);
  assert.equal(result.rows[1].allMissing, true);
  const low = result.cohorts.find((c) => c.correct === 0);
  assert.equal(low.total, 2);
  assert.equal(low.assessed, 1);
  assert.equal(low.missing, 1);
  assert.equal(low.averages.find((s) => s.goal === "skill").value, 0);
  assert.equal(low.averages.find((s) => s.goal === "overall").n, 0);
});

test("archive matching uses public IDs across username changes and excludes late or incomplete baselines", () => {
  const original = survey([["a", 1], ["b", 0], ["c", 1]]);
  original.students[1].submission.submittedAt = "2027-01-01";
  original.students[2].submission.answers = {};
  const source = archivedSurveyOutcomes({
    header: { id: "saved", endAt: "2026-12-31", createdAt: "2027-02-01" },
    roster: [member("a", 1), { ...member("b", 0), username: "new" }, member("c", 0), member("left", 1)],
    report: { students: [{ username: "new", evidence: [item("test", 0)] }] },
  });
  const result = surveyOutcomeAnalysis(original, source);
  assert.equal(result.paired, 1);
  assert.equal(result.late, 1);
  assert.equal(result.rows.find((r) => r.id === "b").baselineStatus, "lateSurvey");
  assert.equal(result.rows.find((r) => r.id === "c").baselineStatus, "incompleteSurvey");
  assert.equal(result.rows.find((r) => r.id === "left").archiveOnly, true);
  assert.equal(result.rows.find((r) => r.id === "left").baselineStatus, "noSurveyRecord");
  assert.equal(result.rows.find((r) => r.id === "b").rates.skill, 0);
  assert.equal(archivedSurveyOutcomes({
    header: { id: "early", createdAt: "2026-10-01", endAt: "2026-12-31" },
    roster: [], report: { students: [] },
  }).cutoff, "2026-10-01");
});

test("paired changes require explicit later retests and use equal student weights", () => {
  const source = { members: [
    member("a", 1, [
      item("obj-a", 0, false, "2026-12-01"), item("obj-a-r", 1),
      item("obj-b", 0, false, "2026-12-01"), item("obj-b-r", 1),
      item("obj-missing", 0, true, "2026-12-01"), item("obj-missing-r", 1),
      item("unrelated", 0, false, "2026-12-01"), item("unrelated-r", 1),
    ]),
    member("b", 1, [item("obj-c", 1, false, "2026-12-01"), item("obj-c-r", 0),
      item("obj-early", 0), item("obj-early-r", 1, false, "2026-12-01")]),
  ] };
  const result = surveyOutcomeAnalysis(survey([["a", 1], ["b", 1]]), source).cohorts.find((c) => c.correct === 1);
  assert.equal(result.paired, 2);
  assert.equal(result.pairs, 3);
  assert.equal(result.before, 50);
  assert.equal(result.after, 50);
});

test("CSV preserves blanks and zeros, escapes quotes and neutralizes spreadsheet formulas", () => {
  assert.equal(surveyOutcomeCSV([['=HYPERLINK("a")', 0, "", "line\nbreak"]]),
    '\uFEFF"\'=HYPERLINK(""a"")",0,"","line\nbreak"');
});
