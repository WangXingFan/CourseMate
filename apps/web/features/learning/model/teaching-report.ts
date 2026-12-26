import type { GoalComparison, GoalEvidence, PointComparison, TeachingReportResponse, TeachingReportStudent } from "@deeix/api-contract";

type RecordEntry = { student: TeachingReportStudent; item: GoalEvidence };
type Objective = { goal: string; earned: number; possible: number; lost: number; missing: number; submitted: number };
type PointAnalysis = {
  point: PointComparison;
  students: Set<string>;
  objectives: Map<string, Objective>;
  entries: RecordEntry[];
  lost: number;
  missing: number;
};

export function teachingAnalysis(report: TeachingReportResponse) {
  const byPoint = new Map<string, PointAnalysis>();
  for (const point of report.points) {
    byPoint.set(`point:${point.number}`, { point, students: new Set(), objectives: new Map(), entries: [], lost: 0, missing: 0 });
  }
  let graded = 0;
  let submitted = 0;
  let lost = 0;
  let missing = 0;
  for (const student of report.students) {
    let hasScore = false;
    let hasSubmission = false;
    for (const item of student.evidence) {
      const group = byPoint.get(item.pointId);
      if (!group || item.possible <= 0) continue;
      hasScore = true;
      group.students.add(student.username);
      group.entries.push({ student, item });
      const objective = group.objectives.get(item.goal) ?? { goal: item.goal, earned: 0, possible: 0, lost: 0, missing: 0, submitted: 0 };
      group.objectives.set(item.goal, objective);
      if (item.missing) {
        objective.missing++;
        group.missing++;
        missing++;
      } else {
        hasSubmission = true;
        objective.submitted++;
        objective.earned += item.earned;
        objective.possible += item.possible;
        if (item.earned < item.possible) {
          objective.lost++;
          group.lost++;
          lost++;
        }
      }
    }
    if (hasScore) graded++;
    if (hasSubmission) submitted++;
  }
  const points = [...byPoint.values()];
  const assessed = points.filter((group) => group.entries.length);
  const uncovered = points.filter((group) => !group.entries.length);
  // Only submitted items inform the weakness signal. The report's official
  // attainment and the score bands retain overdue zeros from the server.
  const weak = assessed.flatMap((group) => [...group.objectives.values()].flatMap((o) => {
    if (!o.possible || o.earned * 100 >= o.possible * 60) return [];
    const counts = new Map<string, number>();
    for (const { item } of group.entries) {
      if (item.goal === o.goal && !item.missing && item.earned < item.possible) counts.set(item.questionId, (counts.get(item.questionId) ?? 0) + 1);
    }
    const question = [...counts].sort((a, b) => b[1] - a[1])[0][0];
    return [{ point: group.point, objective: o, rate: 100 * o.earned / o.possible, question }];
  })).sort((a, b) => a.rate - b.rate);
  return { assessed, uncovered, weak, graded, submitted, lost, missing };
}

export function pairedChange(comparison: GoalComparison) {
  if (!comparison.paired) return null;
  const change = Number((comparison.afterRate - comparison.beforeRate).toFixed(2));
  return `${change > 0 ? "+" : ""}${change}`;
}
