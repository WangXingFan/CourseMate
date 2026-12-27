import type { HomeworkReportResponse, HomeworkSubmissionResponse } from "@/shared/api/homeworks";

export function analyzeHomework({ homework, students, submissions }: HomeworkReportResponse) {
  const roster = new Set(students.map((student) => student.id));
  const submitted = submissions.filter((item) => roster.has(item.studentId));
  const total = homework.total ?? 0;
  const scores = submitted.flatMap(({ score }) => score != null && total > 0 ? [score / total * 100] : []);
  const bands = [
    { label: "90–100", min: 90 },
    { label: "80–89", min: 80 },
    { label: "70–79", min: 70 },
    { label: "60–69", min: 60 },
    { label: "0–59", min: 0 },
  ].map((band) => ({ ...band, count: 0 }));
  for (const score of scores) {
    const band = bands.find((item) => score >= item.min);
    if (band) band.count++;
  }

  const graded = submitted.map((submission) => ({
    submission,
    results: new Map(submission.results.map((result) => [result.questionId, result])),
  }));
  const questions = homework.questions.map((question, index) => {
    const options = question.kind === "blank" ? [] : question.options.map(() => 0);
    const blanks = Array.from({ length: question.kind === "blank" ? question.blankCount : 0 }, () => ({ correct: 0, unanswered: 0 }));
    const groups: Record<"correct" | "incorrect" | "unanswered", HomeworkSubmissionResponse[]> = {
      correct: [], incorrect: [], unanswered: [],
    };
    const points: number[] = [];
    for (const { submission, results } of graded) {
      const result = results.get(question.id);
      if (!result?.correct.length) continue;
      const response = submission.answers[index] ?? [];
      const empty = !response.some((value) => value.trim());
      const status = empty ? "unanswered" : result.correct.every(Boolean) ? "correct" : "incorrect";
      groups[status].push(submission);
      if (result.score != null) points.push(result.score);
      if (options.length && !empty) options[Number(response[0])]++;
      blanks.forEach((blank, i) => {
        if (!response[i]?.trim()) blank.unanswered++;
        else if (result.correct[i]) blank.correct++;
      });
    }
    const count = groups.correct.length + groups.incorrect.length + groups.unanswered.length;
    return {
      question, number: index + 1, options, blanks, groups, count,
      accuracy: count ? groups.correct.length / count * 100 : null,
      average: mean(points),
    };
  });
  return {
    submitted: submitted.length, expected: students.length, scores: scores.length, average: mean(scores), bands, questions,
  };
}

function mean(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export type HomeworkAnalysis = ReturnType<typeof analyzeHomework>;
export type HomeworkQuestionAnalysis = HomeworkAnalysis["questions"][number];

export function mostMissed(questions: HomeworkQuestionAnalysis[]) {
  return [...questions].sort((a, b) => b.groups.incorrect.length - a.groups.incorrect.length || a.number - b.number);
}
