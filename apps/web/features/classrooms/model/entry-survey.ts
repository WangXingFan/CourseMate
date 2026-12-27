import type { EntrySurveyDiagnostic, EntrySurveyQuestion, EntrySurveySubmission } from "@deeix/api-contract";

export type SurveyAnswers = EntrySurveySubmission["answers"];

export function toggleSurveyChoice(q: EntrySurveyQuestion, selected: number[], index: number) {
  if (q.kind === "single") return [index];
  if (selected.includes(index)) return selected.filter((item) => item !== index);
  if (index === q.exclusiveIndex) return [index];
  const choices = selected.filter((item) => item !== q.exclusiveIndex);
  return choices.length < q.maxChoices ? [...choices, index] : selected;
}

export function surveyOutcome(diagnostic: EntrySurveyDiagnostic, answers: SurveyAnswers) {
  const value = answers[diagnostic.questionId]?.choices?.[0];
  if (value === undefined) return "missing";
  if (value === diagnostic.unsureIndex) return "unsure";
  return value === diagnostic.correctIndex ? "correct" : "incorrect";
}

export function surveyCounts(question: EntrySurveyQuestion, submissions: EntrySurveySubmission[]) {
  const counts = question.options.map(() => 0);
  for (const { answers } of submissions) {
    for (const choice of answers[question.id]?.choices ?? []) counts[choice]++;
  }
  return counts;
}
