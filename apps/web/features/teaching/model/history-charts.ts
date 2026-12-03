import type { HistoricalAssessment, HistoricalCohortSummary } from "@/shared/api/teaching";

export type HistoryMetric = "mean" | "submissionRate" | "passRate";
export type HistoryKind = "homework" | "lab";
const taskOrder = new Intl.Collator("zh-CN", { numeric: true });
const taskNumber = /(?:作业|实验)\s*([0-9]+|[一二三四五六七八九十]+)/;

function ordinal(title: string) {
  const raw = title.match(taskNumber)?.[1];
  if (!raw) return Number.POSITIVE_INFINITY;
  if (/^\d+$/.test(raw)) return Number(raw);
  const digits = "零一二三四五六七八九";
  const parts = raw.split("十");
  return parts.length === 2 ? (parts[0] ? digits.indexOf(parts[0]) : 1) * 10 + (parts[1] ? digits.indexOf(parts[1]) : 0) : digits.indexOf(raw);
}

export function historyAxisLabel(value: string, maximum = 16) {
  let width = 0, result = "";
  for (const char of value) {
    width += char.charCodeAt(0) > 255 ? 2 : 1;
    if (width > maximum) return `${result}…`;
    result += char;
  }
  return result;
}

export function historyTaskLabel(value: string) {
  return value.match(taskNumber)?.[0] ?? historyAxisLabel(value, 14);
}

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
  const titles = [...new Set(cohorts.flatMap(c => c.assessments.filter(a => a.kind === kind).map(a => a.title)))].sort((a, b) => ordinal(a) - ordinal(b) || taskOrder.compare(a, b));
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
