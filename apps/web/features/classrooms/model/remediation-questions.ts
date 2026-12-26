import type { QuizQuestionResponse } from "@deeix/api-contract";
import type { ClassroomQuizDTO, ClassroomQuizReportDTO } from "@/shared/api/classroom-types";

// These are later activities on the same objective, not a second retest.
export function relatedGoalPractice(report: ClassroomQuizReportDTO, quizzes: ClassroomQuizDTO[]) {
  const comparison = report.comparison;
  if (comparison?.afterStatus !== "closed") return [];
  const retest = quizzes.find((quiz) => quiz.id === comparison.afterId);
  if (!retest?.closedAt) return [];
  const closedAt = Date.parse(retest.closedAt);
  return quizzes.filter((quiz) => {
    if (quiz.purpose !== "remediation" || !quiz.hasGoalBaseline || quiz.status === "draft" || Date.parse(quiz.createdAt) < closedAt) return false;
    const target = quiz.questions[0]?.alignment;
    return target?.pointId && report.quiz.questions.some(({ alignment }) =>
      alignment?.pointId === target.pointId && alignment.goal === target.goal);
  });
}

// The same exercise can appear under a public practice ID or its original ID.
function questionKey(id: string) {
  return id.startsWith("sp:") ? id.slice(id.lastIndexOf(":") + 1) : id;
}

function questionFamily(key: string) {
  return key.replace(/-v[12]$/, "").replace(/^(kp-.+)-\d+$/, "$1");
}

export function rankRemediationQuestions(questions: QuizQuestionResponse[], answered: string[]) {
  const seen = new Set(answered.map(questionKey));
  const families = new Set([...seen].map(questionFamily));
  const fresh: QuizQuestionResponse[] = [], variants: QuizQuestionResponse[] = [], repeats: QuizQuestionResponse[] = [];
  for (const question of questions) {
    const key = questionKey(question.id);
    const family = questionFamily(key);
    if (seen.has(key)) repeats.push(question);
    else if (families.has(family)) variants.push(question);
    else {
      families.add(family);
      fresh.push(question);
    }
  }
  const candidates = [...fresh, ...variants];
  return {
    questions: [...candidates, ...repeats],
    selected: candidates.slice(0, 3).map((q) => q.id),
    repeats: repeats.map((q) => q.id),
  };
}
