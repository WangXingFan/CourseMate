import { LAB_FLOWS, labStepTrials } from "./virtual-lab-flow.ts";
import { readBlackBoxTrial } from "./virtual-lab-black-box.ts";
import { readDiagnosisTrial } from "./virtual-lab-response-diagnosis.ts";
import { readEcgObservation } from "./virtual-lab-ecg.ts";
import type { LabTaskRecord, LabTrial } from "@/public/vendor/signal-lab/core.mjs";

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
