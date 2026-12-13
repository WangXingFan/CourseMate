import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createVirtualLabEngine } from "../public/vendor/signal-lab/core.mjs";
import { LAB_FLOWS, labReading } from "../features/learning/model/virtual-lab-flow.ts";
import { freezeLabReport, labReportCharts, labReportDate, labReportFigures, labReportTrials } from "../features/learning/model/virtual-lab-report.ts";
import { createVirtualLabEngine as legacyEngine } from "../public/vendor/signal-lab/legacy-v1.mjs";
import { labAnswers } from "./virtual-lab-fixtures.mjs";
import { BLACK_BOX_PROBES, blackBoxParams, blackBoxScene, createBlackBoxes } from "../features/learning/model/virtual-lab-black-box.ts";
import { createDiagnosisCases, diagnosisScene, expectedDiagnosis } from "../features/learning/model/virtual-lab-response-diagnosis.ts";
import { ECG_EXERCISES, ECG_STATIONS, ecgObservationScene } from "../features/learning/model/virtual-lab-ecg.ts";
import { labReportGrade } from "../features/learning/model/teacher-lab-report.ts";

test("report cover uses the saved official total and distinguishes missing from zero", () => {
  const task = { attempts: [], checkpoints: [], corrections: [] };
  assert.equal(labReportGrade(undefined), null);
  assert.equal(labReportGrade({ total: 0, tasks: [task] }), null);
  assert.equal(labReportGrade({ total: 5, tasks: [task], adjustments: [{ delta: 5 }] }), 5);
  assert.equal(labReportGrade({ total: 0, tasks: [{ ...task, attempts: [{ submittedAt: "2026-12-03", result: { score: 0 } }] }] }), 0);
  assert.equal(labReportGrade({ total: 88.5, tasks: [{ ...task, corrections: [{ score: 23 }] }] }), 88.5);
});

test("experiment names match the homepage, workbench, exports and teaching materials", () => {
  const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
  const messages = JSON.parse(read("../i18n/messages/zh-CN/learning.json"));
  const exports = read("../../../backend/internal/application/exports/workbook.go");
  const materials = [read("../public/learning/lab-student-guide.md"), read("../public/learning/lab-scoring-standard.md")];
  for (const course of createVirtualLabEngine().courses) {
    assert.equal(messages.virtualLab.courses[course.id].title.split(" · ")[1], course.name);
    assert.ok(exports.includes(`"${course.id}": "${course.name}"`));
    for (const material of materials) assert.match(material, new RegExp(`^## .*${course.name}`, "m"));
  }
});

test("frozen reports preserve selected-course evidence and isolate later edits and other courses", () => {
  const legacy = legacyEngine();
  legacy.records.data.tasks["L3-3"].analysis = "Historical L3 analysis";
  legacy.records.data.tasks["L3-3"].figures.push({ time: new Date().toISOString(), params: legacy.defaults("L3-3"), answers: legacy.defaultAnswers("L3-3") });
  const engine = createVirtualLabEngine();
  engine.records.import(legacy.records.data);
  engine.records.data.tasks["L1-1"].analysis = "Other course private analysis";
  const record = engine.records.data.tasks["L3-1"];
  record.analysis = "Saved L3 analysis";
  engine.records.trial("L3-1", engine.scene("L3-1", record.params), null);
  const frozen = freezeLabReport(engine, "L3");
  record.analysis = "Later change";
  assert.equal(frozen.records.data.tasks["L3-1"].analysis, "Saved L3 analysis");
  assert.equal(frozen.records.data.tasks["L1-1"].analysis, "");
  assert.equal(frozen.records.data.legacyArchive.tasks["L3-3"].analysis, "Historical L3 analysis");
  for (const [id, task] of Object.entries(frozen.records.data.legacyArchive.tasks)) {
    if (!id.startsWith("L3-")) assert.equal(task.analysis, "");
  }
  const charts = labReportCharts(frozen, "L3", false);
  assert.ok(charts.every((item) => item.taskID.startsWith("L3-")));
  assert.ok(charts[0].figures[0].plots.length > 0);
  const archiveCharts = labReportCharts(frozen, "L3", true).find((item) => item.figures[0]?.readings.appVersion === "1.0.0");
  assert.ok(archiveCharts.figures[0].plots.length > 0, "AI sees numeric data for included historical figures too");
  assert.equal(engine.records.data.tasks["L1-1"].analysis, "Other course private analysis");
});

test("reports keep the latest saved evidence for each comparison and the last exploration", () => {
  const engine = createVirtualLabEngine(), id = "L1-1", record = engine.records.data.tasks[id];
  for (const step of LAB_FLOWS[id].steps) {
    record.params = { ...engine.defaults(id), ...step.params };
    record.answers = labAnswers(id, record.params);
    const scene = engine.scene(id, record.params, record.answers);
    scene.readings.exerciseStep = step.key;
    scene.readings.observation = { step: step.key, value: labReading(scene.readings, step.observation.reading) };
    for (let repeat = 0; repeat < 12; repeat++) engine.records.trial(id, scene, null);
  }
  const before = JSON.stringify(record);
  const selected = labReportTrials(id, record);
  assert.deepEqual(selected, [record.trials[11], record.trials[23], record.trials[35], record.trials[47]]);
  assert.deepEqual(labReportFigures(selected), [selected[0], selected[3]]);
  assert.equal(JSON.stringify(record), before, "Export must not change or delete saved evidence");
  record.params = { ...engine.defaults(id), shift: 2 };
  engine.records.trial(id, engine.scene(id, record.params), null);
  assert.equal(labReportTrials(id, record).at(-1), record.trials.at(-1));
});

test("older trials are deduplicated using parameters and answers while retaining saved readings", () => {
  const engine = createVirtualLabEngine(), id = "L3-1", record = engine.records.data.tasks[id];
  for (let i = 0; i < 20; i++) {
    record.params.A = 1 + i % 7;
    engine.records.trial(id, engine.scene(id, record.params), null);
  }
  record.trials.at(-1).measurements.support = [7, null];
  const result = labReportTrials(id, record);
  assert.equal(result.length, 5);
  assert.ok(result.includes(record.trials.at(-1)));
  assert.deepEqual(result.find((trial) => trial === record.trials.at(-1)).measurements.support, [7, null]);
});

test("empty reports never fabricate trials or figures, and dates use saved trials", () => {
  const engine = createVirtualLabEngine();
  for (const id of engine.taskIds) {
    assert.deepEqual(labReportTrials(id, engine.records.data.tasks[id]), []);
    assert.deepEqual(labReportFigures([]), []);
  }
  assert.equal(labReportDate([{ time: "2025-09-15T10:00:00+08:00" }, { time: "2025-09-14T10:00:00+08:00" }]), "2025-09-15");
});

test("reports retain every black-box probe, diagnosis case and ECG station after repeated saves", () => {
  const engine = createVirtualLabEngine();
  const save = (id, params, scene) => {
    const record = engine.records.data.tasks[id];
    record.params = params;
    for (let repeat = 0; repeat < 3; repeat++) engine.records.trial(id, scene, null);
  };
  for (const box of createBlackBoxes(engine.records.data.tasks["L1-2"], () => 0.5)) {
    for (const probe of BLACK_BOX_PROBES) save("L1-2", blackBoxParams(engine, box, probe), blackBoxScene(engine, box, probe));
  }
  const cases = createDiagnosisCases(engine.records.data.tasks["L1-3"], () => 0.5);
  for (const [index, item] of cases.entries()) {
    save("L1-3", { ...engine.defaults("L1-3"), enabled: "on", initial: item.initial, A: item.amplitude }, diagnosisScene(engine, cases, index, expectedDiagnosis(item)));
  }
  for (const station of ECG_STATIONS) {
    const exercise = ECG_EXERCISES[station];
    const observation = { station, widths: [...exercise.widths], width: exercise.widths[1], startTime: 400, time: 420, answer: exercise.answer };
    save("L1-4", { ...engine.defaults("L1-4"), kind: "ecg", width: observation.width / 1000, time: 0.42 }, ecgObservationScene(engine, observation));
  }
  for (const [id, count] of [["L1-2", 9], ["L1-3", 3], ["L1-4", 3]]) {
    const record = engine.records.data.tasks[id];
    assert.deepEqual(labReportTrials(id, record), Array.from({ length: count }, (_, index) => record.trials[index * 3 + 2]));
  }
});
