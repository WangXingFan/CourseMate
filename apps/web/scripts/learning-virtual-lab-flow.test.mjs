import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import katex from "katex";
import { createVirtualLabEngine } from "../public/vendor/signal-lab/core.mjs";
import { LAB_FLOWS, firstMissingLabStep, hasLabStepEvidence, labMeasurementAt, labMissingWork, labPredictionDiffers, labReading, labStepTrials, labTaskComplete, labTrialPrediction, matchesLabStep, resumeLabStep, validLabObservation } from "../features/learning/model/virtual-lab-flow.ts";
import { LAB_PREDICTION_FORMULAS, labAnswerFormulas, labAssessmentMetrics, labObservationFormulas, labObservationPlotKey, labPredictionPlot, labSystemPropertyReadout, labWorkbenchParameterChange } from "../features/learning/model/virtual-lab-presentation.ts";
import { labAnswers } from "./virtual-lab-fixtures.mjs";

function explanationHasFormula(explanation) {
  return ["what", "how", "takeaway"].some((key) => Array.isArray(explanation[key]) && explanation[key].some((part) => part && typeof part === "object" && typeof part.formula === "string"));
}

function observedScene(engine, id, step) {
  const record = engine.records.data.tasks[id], scene = engine.scene(id, record.params, record.answers);
  scene.readings.exerciseStep = step.key;
  if (step.observation) scene.readings.observation = { step: step.key, value: labReading(scene.readings, step.observation.reading) };
  return scene;
}

test("L2-2 assessment workbench hides graded readings", () => {
  const engine = createVirtualLabEngine();
  for (const params of [{ A: 1, T: 0.5, center: 0 }, { A: 2, T: 1.5, center: 0.75 }]) {
    const scene = engine.scene("L2-2", { ...engine.defaults("L2-2"), ...params }, {});
    const labels = scene.metrics.map((metric) => metric.label);
    for (const label of ["第一正零点", "X(0)", "主瓣零点间宽度", "f=0.25 Hz 相位"]) assert.ok(labels.includes(label));
    assert.deepEqual(labAssessmentMetrics("L2-2", scene.metrics), []);
  }
});

test("L2-1 assessment workbench hides harmonic counts and peak values", () => {
  const engine = createVirtualLabEngine();
  for (const K of ["3", "7", "15"]) {
    const scene = engine.scene("L2-1", { ...engine.defaults("L2-1"), K }, {});
    const labels = scene.metrics.map((metric) => metric.label);
    for (const label of ["实际叠加项数", "最高频率", "合成最大值"]) assert.ok(labels.includes(label));
    assert.deepEqual(labAssessmentMetrics("L2-1", scene.metrics), []);
  }
});

test("L2-3 assessment workbench hides probe ratios and the pass flag", () => {
  const engine = createVirtualLabEngine();
  for (const params of [{ filterType: "lowpass", fc: 2 }, { filterType: "notch", center: 50, alpha: 10 }]) {
    const scene = engine.scene("L2-3", { ...engine.defaults("L2-3"), ...params }, {});
    const labels = scene.metrics.map((metric) => metric.label);
    for (const label of ["10 Hz 幅度比", "50 Hz 幅度比", "双项指标"]) assert.ok(labels.includes(label));
    assert.deepEqual(labAssessmentMetrics("L2-3", scene.metrics), []);
  }
});

test("L2-4 assessment workbench hides numeric readouts for the sampling checkpoints", () => {
  const engine = createVirtualLabEngine();
  const setups = [
    { mode: "base", fs: "15", candidate: 5 },
    { mode: "audio", fs: "4000", antiAlias: "off" },
    { mode: "audio", fs: "4000", antiAlias: "on", filterOrder: "2", filterCutoff: 200 },
  ];
  for (const params of setups) {
    const scene = engine.scene("L2-4", { ...engine.defaults("L2-4"), ...params }, {});
    assert.ok(scene.metrics.length > 0);
    assert.deepEqual(labAssessmentMetrics("L2-4", scene.metrics), []);
  }
});

test("L2-4 workbench keeps the audio mode and 4 kHz sampling rate selectable", () => {
  const engine = createVirtualLabEngine();
  const defaults = engine.defaults("L2-4");
  const audioMode = labWorkbenchParameterChange("L2-4", defaults, { mode: "audio" });
  assert.equal(audioMode.mode, "audio");
  assert.equal(audioMode.fs, "4000");
  assert.equal(engine.validParams("L2-4", audioMode), true);

  const fourKilohertz = labWorkbenchParameterChange("L2-4", defaults, { fs: "4000" });
  assert.equal(fourKilohertz.mode, "audio");
  assert.equal(engine.validParams("L2-4", fourKilohertz), true);

  const baseMode = labWorkbenchParameterChange("L2-4", audioMode, { mode: "base" });
  assert.equal(baseMode.mode, "base");
  assert.equal(baseMode.fs, "100");
  assert.equal(engine.validParams("L2-4", baseMode), true);

  const alternateRate = labWorkbenchParameterChange("L2-4", audioMode, { fs: "25" });
  assert.equal(alternateRate.mode, "base");
  assert.equal(alternateRate.fs, "25");
  assert.equal(engine.validParams("L2-4", alternateRate), true);
});

test("all guided comparisons have valid setups, bilingual prompts and portable evidence", async () => {
  const messages = await Promise.all(["zh-CN", "en-US"].map(async (locale) => JSON.parse(await readFile(new URL(`../i18n/messages/${locale}/learning.json`, import.meta.url), "utf8")).virtualLab.flow));
  const engine = createVirtualLabEngine();
  for (const message of messages) {
    assert.ok(message.explanation.title);
    assert.ok(message.explanation.what);
    assert.ok(message.explanation.how);
    assert.ok(message.explanation.takeaway);
  }
  for (const key of ["affine", "square"]) assert.deepEqual(LAB_FLOWS["L1-2"].steps.find((step) => step.key === key).initial, { x1: "step", x2: "step", alpha: 1, beta: 1 });
  assert.deepEqual(Object.fromEntries(Object.entries(LAB_FLOWS).map(([id, flow]) => [id, flow.steps.length])), {
    "L1-1": 4, "L1-2": 5, "L1-3": 5, "L1-4": 5, "L2-1": 3, "L2-2": 4,
    "L2-3": 4, "L2-4": 5, "L3-1": 3, "L3-2": 5, "L3-3": 5, "L3-4": 3,
  });
  assert.deepEqual(Object.keys(LAB_FLOWS), engine.taskIds);
  for (const [id, flow] of Object.entries(LAB_FLOWS)) {
    const record = engine.records.data.tasks[id];
    assert.equal(firstMissingLabStep(flow, record), 0);
    for (const step of flow.steps) {
      for (const message of messages) {
        assert.ok(message.tasks[id].question);
        assert.ok(message.tasks[id].given);
        assert.ok(message.tasks[id].objective);
        assert.ok(message.tasks[id].explanation.what);
        assert.ok(message.tasks[id].explanation.how);
        assert.ok(message.tasks[id].explanation.takeaway);
        assert.ok(explanationHasFormula(message.tasks[id].explanation), `${id} explanation uses inline formulas`);
        assert.ok(message.estimateReading);
        assert.ok(message.showReading);
        if (step.observation) assert.ok(message.readings[step.observation.reading.replaceAll(".", "_")]);
        assert.ok(message.tasks[id].steps[step.key]);
        if (id === "L3-3") {
          assert.ok(message.tasks[id].guide.title);
          assert.ok(message.tasks[id].instructions[step.key]);
          if (step.predictedReadingKey) assert.ok(message.tasks[id].estimate[step.key]);
        }
      }
      record.params = { ...engine.defaults(id), ...step.initial, ...step.params };
      if (step.key === "ninety") record.params.measureTime = 2.3;
      if (step.key === "refine") record.params.T = 1.61;
      if (step.key === "candidate") record.params.candidate = 5;
      if (id === "L2-3" && step.key === "design") Object.assign(record.params, { filterType: "notch", center: 50, alpha: 10 });
      if (id === "L3-3" && ["design", "frequency"].includes(step.key)) Object.assign(record.params, { center: 50, alpha: 10 });
      assert.ok(engine.validParams(id, record.params), `${id}/${step.key}`);
      record.answers = labAnswers(id, record.params);
      assert.ok(matchesLabStep(step, record), `${id}/${step.key}`);
      const currentScene = engine.scene(id, record.params, record.answers);
      assert.ok((step.hiddenMetrics ?? []).every((label) => currentScene.metrics.some((metric) => metric.label === label)), `${id}/${step.key} names metrics to hide`);
      if (step.predictedReadingKey) {
        const predicted = labMeasurementAt(currentScene.readings, step.predictedReadingKey);
        assert.ok(typeof predicted === "boolean" || typeof predicted === "number" && Number.isFinite(predicted), `${id}/${step.key} estimate reading`);
        assert.equal(step.predictedReadingKey, step.observation?.reading, `${id}/${step.key} stores a measured estimate`);
      }
      engine.records.trial(id, observedScene(engine, id, step), null);
    }
    assert.equal(firstMissingLabStep(flow, record), -1, id);
    if (["L1-2", "L1-3", "L1-4"].includes(id)) continue;
    assert.deepEqual(labMissingWork(id, record), ["enterPrediction"], id);
    record.prediction = "Initial prediction";
    assert.deepEqual(labMissingWork(id, record), [], id);
    assert.equal(labTaskComplete(id, record), false, id);
    record.completion = { confirmed: true, confirmedAt: new Date().toISOString() };
  }
  const restored = createVirtualLabEngine();
  restored.records.import(JSON.parse(JSON.stringify(engine.records.data)));
  for (const [id, flow] of Object.entries(LAB_FLOWS)) {
    const record = restored.records.data.tasks[id];
    assert.equal(firstMissingLabStep(flow, record), -1, id);
    if (engine.records.data.tasks[id].completion.confirmed) assert.ok(labTaskComplete(id, record), id);
  }
});

test("response comparisons isolate sources and show opposite directions with the same input", () => {
  const engine = createVirtualLabEngine(), id = "L1-3", flow = LAB_FLOWS[id];
  const record = engine.records.data.tasks[id], scenes = {};
  for (const step of flow.steps) {
    assert.equal(step.predictedReadingKey, undefined, "Observation begins without guessing an exact response value");
    assert.equal(step.observation, undefined, "Readings are saved automatically");
    assert.equal(matchesLabStep(step, { params: step.initial, answers: {} }), false, "Each comparison begins before the required operation");
    record.params = { ...engine.defaults(id), ...step.params };
    const scene = observedScene(engine, id, step);
    scenes[step.key] = scene;
    for (const point of scene.readings.atTimes) {
      const input = step.params.enabled === "on" ? step.params.A : 0;
      const expected = input + (step.params.initial - input) * Math.exp(-point.t);
      assert.ok(Math.abs(point.total - expected) < 1e-9);
      assert.ok(Math.abs(point.zeroInput + point.zeroState - point.total) < 1e-9);
    }
    engine.records.trial(id, scene, null);
  }
  assert.ok(scenes.zeroInput.readings.atTimes.every((point) => point.zeroState === 0));
  assert.ok(scenes.zeroState.readings.atTimes.every((point) => point.zeroInput === 0));
  assert.ok(scenes.total.readings.atTimes[1].total < scenes.total.readings.initial, "A positive input can accompany a falling output");
  assert.ok(scenes.lower.readings.atTimes[1].total > scenes.lower.readings.initial);
  for (let i = 0; i < 4; i++) {
    assert.equal(scenes.lower.readings.atTimes[i].zeroState, scenes.total.readings.atTimes[i].zeroState, "Changing initial state leaves the input contribution unchanged");
    assert.equal(scenes.zeroInput.readings.atTimes[i].zeroInput, scenes.total.readings.atTimes[i].zeroInput);
    assert.equal(scenes.zeroState.readings.atTimes[i].zeroState, scenes.total.readings.atTimes[i].zeroState);
    assert.equal(scenes.amplitude.readings.atTimes[i].zeroInput, scenes.lower.readings.atTimes[i].zeroInput, "Changing the input leaves the initial-state contribution unchanged");
    assert.equal(scenes.amplitude.readings.atTimes[i].zeroState, 2 * scenes.lower.readings.atTimes[i].zeroState);
  }
  assert.equal(firstMissingLabStep(flow, record), -1, "Saving the operated setup and automatic readings completes each comparison");
  const off = { ...record.params, enabled: "off" };
  assert.deepEqual(engine.scene(id, { ...off, A: 1 }, {}).readings.atTimes, engine.scene(id, { ...off, A: 2 }, {}).readings.atTimes, "The amplitude knob has no effect while input is off");
});

test("prediction difference uses a 20 percent numeric threshold and exact boolean comparison", () => {
  assert.equal(labPredictionDiffers(120, 100), false);
  assert.equal(labPredictionDiffers(121, 100), true);
  assert.equal(labPredictionDiffers(0, 0), false);
  assert.equal(labPredictionDiffers(0.01, 0), true);
  assert.equal(labPredictionDiffers(true, 1), false);
  assert.equal(labPredictionDiffers(false, 1), true);
});

test("system-property comparisons ask for a difference and show paired readings at one useful time", () => {
  const engine = createVirtualLabEngine();
  const expected = { affine: true, square: true, timescale: true, delay: false, integrator: false };
  for (const step of LAB_FLOWS["L1-2"].steps) {
    const params = { ...engine.defaults("L1-2"), ...step.params };
    const scene = engine.scene("L1-2", params, { evidence: params.test === "linearity" ? `x1=${params.x1}; x2=${params.x2}; alpha=${params.alpha}; beta=${params.beta}` : `x1=${params.x1}; delay=${params.delay}` });
    const result = labSystemPropertyReadout(engine, scene);
    assert.equal(step.predictedReadingKey, "counterexample");
    assert.equal(step.observation?.reading, "counterexample");
    assert.equal(scene.readings.counterexample, expected[step.key]);
    assert.ok(result, `${step.key} has a paired plot reading`);
    assert.equal(result.counterexample, expected[step.key]);
    assert.ok(Math.abs(result.difference - Math.abs(result.a - result.b)) < 1e-9);
    assert.ok(Math.abs(result.time - 1.5) < 0.01 || result.counterexample);
  }
});

test("older max-difference trials still count as completed system-property comparisons", () => {
  const engine = createVirtualLabEngine(), step = LAB_FLOWS["L1-2"].steps[0], params = { ...engine.defaults("L1-2"), ...step.params };
  const scene = engine.scene("L1-2", params, { evidence: `x1=${params.x1}; x2=${params.x2}; alpha=${params.alpha}; beta=${params.beta}` });
  const legacyTrial = { params, answers: {}, measurements: { ...scene.readings, observation: { step: step.key, reading: "maxDifference", value: scene.readings.maxDifference, predictedValue: scene.readings.maxDifference } } };
  assert.equal(hasLabStepEvidence(step, legacyTrial), true);
  assert.deepEqual(labTrialPrediction(step, legacyTrial), { predictedValue: true, value: 1 });
});

test("step estimates round-trip without changing the lab record schema", () => {
  const engine = createVirtualLabEngine(), id = "L1-1", step = LAB_FLOWS[id].steps[0], record = engine.records.data.tasks[id];
  record.params = { ...engine.defaults(id), ...step.params };
  const scene = engine.scene(id, record.params);
  scene.readings.observation = { step: step.key, reading: step.observation.reading, value: labReading(scene.readings, step.observation.reading), predictedValue: 1.1 };
  engine.records.trial(id, scene, null);
  const restored = createVirtualLabEngine();
  restored.records.import(JSON.parse(JSON.stringify(engine.records.data)));
  assert.equal(restored.records.data.tasks[id].trials[0].measurements.observation.predictedValue, 1.1);
  assert.equal(restored.records.data.tasks[id].trials[0].measurements.observation.step, step.key);
  assert.deepEqual(labTrialPrediction(step, restored.records.data.tasks[id].trials[0]), { predictedValue: 1.1, value: 1 });
});

test("predictions have explicit models and input-only plots independent of saved parameters", () => {
  const engine = createVirtualLabEngine();
  for (const [id, flow] of Object.entries(LAB_FLOWS)) {
    assert.ok(LAB_PREDICTION_FORMULAS[id].length);
    const source = labPredictionPlot(engine, id);
    if (id === "L1-2") assert.equal(source, null);
    else {
      assert.equal(source.series.length, 1, id);
      assert.equal(source.key, "given");
      assert.equal(source.marker, undefined);
      assert.ok(source.series[0].points.length > 2);
    }
    const formulas = [...LAB_PREDICTION_FORMULAS[id]];
    for (const step of flow.steps) {
      const params = { ...engine.defaults(id), ...step.params };
      formulas.push(...labAnswerFormulas(id, params), ...labObservationFormulas(id, params));
    }
    for (const formula of formulas) assert.doesNotThrow(() => katex.renderToString(formula, { throwOnError: true }), `${id}: ${formula}`);
  }
  const before = labPredictionPlot(engine, "L1-1");
  assert.ok(before.series[0].points.some(([x, y]) => x === 1 && y === 1));
  Object.assign(engine.records.data.tasks["L1-1"].params, { mode: "impulse", A: 2, shift: 2, a: -1 });
  assert.deepEqual(labPredictionPlot(engine, "L1-1"), before);
  assert.equal(labObservationPlotKey("L1-4", "response0"), "output");
  assert.equal(labObservationPlotKey("L1-4", "overlap0"), "overlap");
  assert.equal(labObservationPlotKey("L2-2", "shift"), "phase");
});

test("audio predictions keep the unfiltered source and expose the current low-pass calculation", () => {
  const engine = createVirtualLabEngine(), id = "L2-4";
  for (const filterOrder of ["1", "2", "3"]) {
    for (const filterCutoff of [200, 1000]) {
      const params = { ...engine.defaults(id), mode: "audio", antiAlias: "on", filterOrder, filterCutoff };
      const source = labPredictionPlot(engine, id, params);
      assert.deepEqual(source, labPredictionPlot(engine, id, { ...params, antiAlias: "off" }), "The given source stays at unit amplitude before filtering");
      assert.equal(Math.max(...source.series[0].points.map(([, value]) => value)), 1);
      const formulas = labObservationFormulas(id, params);
      assert.ok(formulas.some((formula) => formula.includes("0.05")), "The requirement is visible before prediction");
      assert.ok(formulas.some((formula) => formula.includes("f_{\\mathrm{alias}}=\\min(r,f_s-r)")), "The general fold-frequency calculation is visible before prediction");
      assert.ok(formulas.some((formula) => formula.includes(`(3000/${filterCutoff})^{${2 * Number(filterOrder)}}`)));
      for (const formula of formulas) assert.doesNotThrow(() => katex.renderToString(formula, { throwOnError: true }));
      const scene = engine.scene(id, params, {});
      assert.ok(Math.abs(scene.readings.aliasedAmplitude - 1 / Math.sqrt(1 + (3000 / filterCutoff) ** (2 * Number(filterOrder)))) < 1e-12);
    }
  }
  assert.equal(labObservationFormulas(id, { ...engine.defaults(id), mode: "audio", antiAlias: "off" }).length, 2);
});

test("revisiting a task preserves the current setup and summaries use the most recent matching trial", () => {
  const e = createVirtualLabEngine(), flow = LAB_FLOWS["L1-1"], record = e.records.data.tasks["L1-1"];
  record.params = { ...e.defaults("L1-1"), ...flow.steps[1].params };
  e.records.trial("L1-1", observedScene(e, "L1-1", flow.steps[1]), null);
  e.records.trial("L1-1", observedScene(e, "L1-1", flow.steps[1]), 2);
  assert.equal(labStepTrials(flow, record)[1], record.trials[1]);
  assert.equal(resumeLabStep(flow, record), 1);
  record.params = { ...record.params, ...flow.steps[3].params };
  assert.equal(resumeLabStep(flow, record), 3, "A saved narrow pulse must not be labeled as the original triangle");
  const refine = LAB_FLOWS["L3-4"].steps.at(-1);
  assert.equal(matchesLabStep(refine, { params: { T: 3 }, answers: {} }), false);
  assert.equal(matchesLabStep(refine, { params: { T: 1.61 }, answers: {} }), true);
});

test("one saved trial cannot satisfy multiple comparisons, and templates must be filled", () => {
  const e = createVirtualLabEngine(), record = e.records.data.tasks["L2-4"], flow = LAB_FLOWS["L2-4"];
  record.params.fs = "15";
  e.records.trial("L2-4", observedScene(e, "L2-4", flow.steps[2]), null);
  assert.equal(labStepTrials(flow, record).filter(Boolean).length, 1);
  assert.ok(labStepTrials(flow, record)[2]);
  assert.equal(labStepTrials(flow, record)[3], undefined);
  const laplace = e.records.data.tasks["L3-1"], first = LAB_FLOWS["L3-1"].steps[0];
  laplace.params = { ...laplace.params, ...first.params };
  assert.equal(matchesLabStep(first, laplace), false);
  Object.assign(laplace.answers, { coefficient: "1", denShift: "0.5", delay1: "0" });
  assert.equal(matchesLabStep(first, laplace), true, "The unused second delay is not required for an exponential");
  assert.equal(firstMissingLabStep(LAB_FLOWS["L1-1"], e.records.data.tasks["L1-1"]), 0, "Progress remains isolated by task");
});

test("saving presets alone cannot finish a comparison; readings must match the current signal", () => {
  const e = createVirtualLabEngine(), record = e.records.data.tasks["L1-1"], step = LAB_FLOWS["L1-1"].steps[0];
  record.params = { ...record.params, ...step.params };
  const scene = e.scene("L1-1", record.params);
  e.records.trial("L1-1", scene, null);
  assert.equal(labStepTrials(LAB_FLOWS["L1-1"], record).filter(Boolean).length, 0);
  for (const value of ["", " ", "Infinity", "abc", "3"]) assert.equal(validLabObservation(step, scene.readings, value), false, value);
  assert.equal(validLabObservation(step, scene.readings, "1.03"), true, "Allow normal plot reading error");
  record.params.shift = 2;
  assert.equal(validLabObservation(step, e.scene("L1-1", record.params).readings, "1.03"), false, "Changing the signal invalidates the previous reading");
  const restored = createVirtualLabEngine();
  restored.records.import(JSON.parse(JSON.stringify(e.records.data)));
  assert.equal(restored.records.data.tasks["L1-1"].trials.length, 1, "Old observations are preserved even if they do not satisfy the new exercise");
});

test("independent searches must achieve the target, and incorrect coefficients cannot count", () => {
  const e = createVirtualLabEngine();
  for (const [id, key, good, bad] of [["L2-4", "candidate", 5, 10], ["L3-2", "measureTime", 2.3, 2], ["L3-4", "T", 1.61, 1.4]]) {
    const step = LAB_FLOWS[id].steps.find((step) => step.key === ({ "L2-4": "candidate", "L3-2": "ninety", "L3-4": "refine" })[id]), params = { ...e.defaults(id), ...step.params, [key]: good }, answers = labAnswers(id, params);
    const evidence = () => ({ params, answers, measurements: { ...e.scene(id, params, answers).readings, exerciseStep: step.key, observation: step.observation && { step: step.key, value: params[key] } } });
    assert.equal(hasLabStepEvidence(step, evidence()), true, id);
    params[key] = bad;
    assert.equal(hasLabStepEvidence(step, evidence()), false, id);
  }
  const id = "L3-1", step = LAB_FLOWS[id].steps[0], params = { ...e.defaults(id), ...step.params }, answers = { coefficient: "0", denShift: "0", delay1: "0", delay2: "" };
  assert.equal(hasLabStepEvidence(step, { params, answers, measurements: e.scene(id, params, answers).readings }), false);
});

test("L3-2 checks the response at fixed times and the cursor time at 90%, preserving earlier trials", () => {
  const e = createVirtualLabEngine(), id = "L3-2", flow = LAB_FLOWS[id];
  const record = e.records.data.tasks[id], step = flow.steps[1], search = flow.steps[2];
  record.params = { ...record.params, ...step.params };
  record.answers = labAnswers(id, record.params);
  const scene = e.scene(id, record.params, record.answers);
  assert.ok(validLabObservation(step, scene.readings, "0.6321"));
  assert.equal(validLabObservation(step, scene.readings, "1 s"), false);
  assert.equal(hasLabStepEvidence(step, { ...record, measurements: scene.readings }), false);
  scene.readings.exerciseStep = "extra";
  e.records.trial(id, scene, 1);
  assert.equal(labStepTrials(flow, record)[1], undefined);
  scene.readings = { ...scene.readings, exerciseStep: step.key, observation: null };
  e.records.trial(id, scene, 1);
  assert.equal(labStepTrials(flow, record)[1], record.trials[1]);
  const readings = e.scene(id, { ...record.params, measureTime: 2.3 }, record.answers).readings;
  assert.ok(validLabObservation(search, readings, "2.30 s"));
  assert.equal(validLabObservation(search, readings, "0.900"), false);
});

// A changing pulse width must never replace the fixed reference with the answer.
test("every reading prediction retains its input and the pulse reference stays at 0.5 s", () => {
  const engine = createVirtualLabEngine();
  for (const [id, flow] of Object.entries(LAB_FLOWS)) {
    for (const step of flow.steps.filter((item) => item.predictedReadingKey)) {
      const params = { ...engine.defaults(id), ...step.params };
      const plot = labPredictionPlot(engine, id, params);
      assert.ok(plot?.series.length, `${id}/${step.key} must show a reference`);
      assert.equal(plot.marker, undefined);
      if (id === "L1-1" && params.mode === "impulse") {
        assert.equal(Math.max(...plot.series[0].points.map(([, y]) => y)), 2);
        assert.ok(plot.series[0].points.some(([x, y]) => x === 0.5 && y === 2));
      }
    }
  }
});
