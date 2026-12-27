import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../features/classrooms/model/entry-survey.ts", import.meta.url), "utf8");
const { toggleSurveyChoice, surveyOutcome, surveyCounts } = await import(
  `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`
);

test("survey choices respect exclusive answers and multiple-choice limits", () => {
  const q = { kind: "multiple", maxChoices: 2, exclusiveIndex: 3 };
  assert.deepEqual(toggleSurveyChoice(q, [0, 2], 3), [3]);
  assert.deepEqual(toggleSurveyChoice(q, [3], 1), [1]);
  assert.deepEqual(toggleSurveyChoice(q, [0, 1], 2), [0, 1]);
  assert.deepEqual(toggleSurveyChoice(q, [0, 1], 0), [1]);
  assert.deepEqual(toggleSurveyChoice({ kind: "single" }, [1], 0), [0]);
});

test("survey statistics separate unsure, incorrect and skipped answers", () => {
  const d = { questionId: "check", correctIndex: 1, unsureIndex: 4 };
  const answers = [1, 4, 0].map((choice) => ({ check: { choices: [choice] } }));
  assert.deepEqual([...answers, {}].map((item) => surveyOutcome(d, item)), ["correct", "unsure", "incorrect", "missing"]);
  assert.deepEqual(surveyCounts({ id: "tools", options: ["a", "b", "c"] }, [
    { answers: { tools: { choices: [0, 2] } } }, { answers: { tools: { choices: [0] } } },
  ]), [2, 0, 1]);
});
