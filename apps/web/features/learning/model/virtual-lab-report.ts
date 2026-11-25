import { LAB_FLOWS, labStepTrials } from "./virtual-lab-flow.ts";
import { blackBoxScene, readBlackBoxTrial } from "./virtual-lab-black-box.ts";
import { diagnosisScene, readDiagnosisTrial } from "./virtual-lab-response-diagnosis.ts";
import { ecgObservationScene, readEcgObservation } from "./virtual-lab-ecg.ts";
import { createVirtualLabEngine } from "../../../public/vendor/signal-lab/core.mjs";
import { createVirtualLabEngine as createFirstEngine } from "../../../public/vendor/signal-lab/legacy-v1.mjs";
import { createVirtualLabEngine as createSecondEngine } from "../../../public/vendor/signal-lab/legacy-v1.1.mjs";
import type { LabTaskRecord, LabTrial, VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";

// Use the last saved evidence for each guided comparison, plus the final trial.
// Keep unclassified older records useful without expanding every repeated save.
export function labReportTrials(id: string, record: LabTaskRecord): LabTrial[] {
  const observations = new Map<string, LabTrial>();
  for (const trial of record.trials) {
    const box = id === "L1-2" ? readBlackBoxTrial(trial) : null;
    const diagnosis = id === "L1-3" ? readDiagnosisTrial(trial) : null;
    const ecg = id === "L1-4" ? readEcgObservation(trial) : null;
    const key = box ? JSON.stringify([box.box.assignment, box.box.id, box.probe])
      : diagnosis ? JSON.stringify([diagnosis.cases, diagnosis.caseIndex]) : ecg?.station;
    if (key) observations.set(key, trial);
  }
  if (observations.size) return [...new Set([...observations.values(), ...record.trials.slice(-1)])];
  const guided = labStepTrials(LAB_FLOWS[id], record).filter((trial): trial is LabTrial => !!trial);
  const latest = record.trials.at(-1);
  if (guided.length) return [...new Set([...guided, ...(latest ? [latest] : [])])];
  const unique = new Map<string, LabTrial>();
  for (const trial of record.trials) {
    const key = JSON.stringify([Object.entries(trial.params).sort(), Object.entries(trial.answers).sort()]);
    unique.delete(key);
    unique.set(key, trial);
  }
  const trials = [...unique.values()];
  return trials.length <= 5 ? trials : [trials[0], ...trials.slice(-4)];
}

export function labReportFigures(trials: LabTrial[]): LabTrial[] {
  return trials.length > 1 ? [trials[0], trials[trials.length - 1]] : trials;
}

export function labReportDate(trials: LabTrial[]): string {
  const latest = trials.map((trial) => trial.time).sort().at(-1);
  const date = latest ? new Date(latest) : new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function labReportScene(engine: VirtualLabEngine, taskID: string, trial: LabTrial) {
  const test = taskID === "L1-2" ? readBlackBoxTrial(trial) : null;
  const diagnosis = taskID === "L1-3" ? readDiagnosisTrial(trial) : null;
  const ecg = taskID === "L1-4" ? readEcgObservation(trial) : null;
  return ecg ? ecgObservationScene(engine, ecg) : diagnosis ? diagnosisScene(engine, diagnosis.cases, diagnosis.caseIndex, diagnosis.answers) : test ? blackBoxScene(engine, test.box, test.probe) : engine.scene(taskID, trial.params, trial.answers);
}

export function freezeLabReport(engine: VirtualLabEngine, courseID: string) {
  const frozen = createVirtualLabEngine();
  const document = structuredClone(engine.records.data);
  for (const id of frozen.taskIds) if (!id.startsWith(`${courseID}-`)) document.tasks[id] = frozen.records.data.tasks[id];
  for (const archive of [document.legacyArchive, document.phaseTwoArchive]) {
    if (!archive) continue;
    // Archive validators require their original task set. Keep the schema and
    // replace unrelated evidence with that version's empty task records.
    const empty = (archive.appVersion === "1.1.0" ? createSecondEngine() : createFirstEngine()).records.data.tasks;
    for (const id of Object.keys(archive.tasks)) if (!id.startsWith(`${courseID}-`)) archive.tasks[id] = empty[id];
  }
  frozen.records.import(document);
  return frozen;
}

export function labReportCharts(engine: VirtualLabEngine, courseID: string, appendix: boolean) {
  const charts = engine.courseIds(courseID).map((id) => {
    const record = engine.records.data.tasks[id];
    const trials = appendix ? record.trials : labReportFigures(labReportTrials(id, record));
    return { taskID: id, figures: trials.map((trial) => ({ time: trial.time, params: trial.params, readings: trial.measurements, plots: labReportScene(engine, id, trial).plots })) };
  });
  if (appendix) for (const archive of [engine.records.data.legacyArchive, engine.records.data.phaseTwoArchive]) {
    if (!archive) continue;
    const previous = archive.appVersion === "1.1.0" ? createSecondEngine() : createFirstEngine();
    for (const [id, record] of Object.entries(archive.tasks)) if (id.startsWith(`${courseID}-`)) {
      charts.push({ taskID: id, figures: record.figures.map((figure) => ({ time: figure.time, params: figure.params, readings: { appVersion: archive.appVersion }, plots: previous.scene(id, figure.params, figure.answers).plots })) });
    }
  }
  return charts;
}
