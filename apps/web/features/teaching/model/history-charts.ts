import type { HistoricalAssessment, HistoricalCohortSummary } from "@/shared/api/teaching";

export type HistoryMetric = "mean" | "submissionRate" | "passRate";
export type HistoryKind = "homework" | "lab";
const taskOrder = new Intl.Collator("zh-CN", { numeric: true });

export function assessmentValue(item: HistoricalAssessment, metric: HistoryMetric): number | null {
  if (metric === "submissionRate") return item.expected ? 100 * item.submitted / item.expected : null;
  if (!item.graded) return null;
  if (metric === "passRate") return 100 * item.distribution.slice(1).reduce((a, b) => a + b, 0) / item.graded;
  return item.scoreSum / item.graded;
}

export function combineHistoryAssessments(items: HistoricalAssessment[]): HistoricalAssessment {
  const result: HistoricalAssessment = { title: "", kind: "", expected: 0, submitted: 0, graded: 0, scoreSum: 0, distribution: [0, 0, 0, 0, 0] };
  for (const item of items) {
    result.expected += item.expected;
    result.submitted += item.submitted;
    result.graded += item.graded;
    result.scoreSum += item.scoreSum;
    result.distribution = result.distribution.map((value, index) => value + (item.distribution[index] ?? 0));
  }
  return result;
}

export function historyChartData(cohorts: HistoricalCohortSummary[], kind: HistoryKind, metric: HistoryMetric) {
  const titles = [...new Set(cohorts.flatMap(c => c.assessments.filter(a => a.kind === kind).map(a => a.title)))].sort(taskOrder.compare);
  const trends = titles.map(title => {
    const point: Record<string, string | number | null> = { name: title };
    for (const cohort of cohorts) {
      const item = cohort.assessments.find(a => a.kind === kind && a.title === title);
      point[`c${cohort.id}`] = item ? assessmentValue(item, metric) : null;
    }
    return point;
  });
  const summaries = cohorts.map(cohort => {
    const total = combineHistoryAssessments(cohort.assessments.filter(a => a.kind === kind));
    return { ...cohort, ...total, value: assessmentValue(total, metric), label: `${cohort.term} · ${cohort.name}` };
  });
  return { trends, summaries };
}
