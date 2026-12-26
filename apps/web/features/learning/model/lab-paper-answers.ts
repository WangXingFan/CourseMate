import type { LabPaperResponse } from "@/shared/api/lab-assessments";
import { isRecord } from "../../../shared/lib/type-guards.ts";
import { parseLabReading } from "./virtual-lab-reading.ts";

export const LAPLACE_CHECKPOINT_TASKS = ["L3-1", "L3-2", "L3-3"];

export const usesFieldScoring = (version?: string) => version === "lab-grade-2026-12-v5";

// Convert only the plot preview. The server grades the original field strings.
function plotValue(raw = "", time = false): string {
  const unit = time ? raw.trim().match(/(毫秒|ms|秒|s)$/)?.[0] ?? "" : "";
  const parts = raw.trim().slice(0, unit ? -unit.length : undefined).split("/");
  const numerator = parseLabReading(parts[0], "");
  const denominator = parts.length === 1 ? 1 : parseLabReading(parts[1], "");
  if (parts.length > 2 || numerator === null || !denominator) return "";
  const value = parseLabReading(`${numerator / denominator}${unit}`, time ? "measureTime" : "");
  return value !== null && Math.abs(value) <= 100 ? String(value) : "";
}

export function laplacePlotAnswers(answers: Record<string, string>) {
  return {
    coefficient: plotValue(answers.c), denShift: plotValue(answers.b),
    delay1: plotValue(answers.d1, true), delay2: plotValue(answers.d2, true),
  };
}

export function firstOrderPlotAnswers(answers: Record<string, string>, initial: string) {
  const suffix = initial === "0" ? "" : initial === "0.5" ? "1" : "2";
  return {
    hShift: "1", xGain: "1", b0: plotValue(answers[`b0${suffix}`]),
    C: suffix ? "1" : plotValue(answers.C), D: plotValue(answers[`D${suffix}`]),
  };
}

export function labPaperAnswers(fields: LabPaperResponse["fields"], source: unknown): Record<string, string> {
  const answers: Record<string, string> = {};
  if (!isRecord(source)) return answers;
  for (const field of fields) {
    const value = source[field.id];
    if (typeof value !== "string") continue;
    if (value && field.kind === "choice" && !field.options.some((option) => option.id === value)) continue;
    answers[field.id] = value;
  }
  return answers;
}
