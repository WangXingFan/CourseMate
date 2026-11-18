import type { LabPaperResponse } from "@/shared/api/lab-assessments";
import { isRecord } from "../../../shared/lib/type-guards.ts";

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
