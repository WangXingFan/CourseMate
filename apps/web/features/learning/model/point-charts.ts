import type { PointComparison, PointScoreStudent } from "@deeix/api-contract";

export const chartKinds = ["bar", "pie", "radar", "line", "scatter", "heat", "cloud"] as const;
export type ChartKind = typeof chartKinds[number];
export type ScoreMetric = "average" | "aggregate";

export function pointName(point: PointComparison) {
  return point.title.replace(/^[\d.]+\s*·\s*/, "");
}

// Dates are Beijing Mondays from the workbook. UTC here keeps distances in whole weeks.
export function weeklySeries(points: PointComparison[]) {
  const dates = [...new Set(points.flatMap((p) => Object.keys(p.weekly)))].sort();
  const first = Date.parse(dates[0]);
  const weeks = dates.map((date) => ({ date, offset: (Date.parse(date) - first) / 604800000 }));
  const series = points.map((p) => {
    let previous = -2;
    const samples = weeks.flatMap(({ date, offset }) => {
      const value = p.weekly[date];
      if (value == null) return [];
      const start = offset !== previous + 1;
      previous = offset;
      return [{ date, offset, value, start }];
    });
    return { point: p, samples };
  });
  return { weeks, series };
}

export function scatterSamples(students: PointScoreStudent[], number: string) {
  const samples = new Map<string, { submitted: number; rate: number; students: string[] }>();
  for (const student of students) {
    const score = student.scores[number];
    if (!score) continue;
    const { submitted, rate } = score;
    const key = `${submitted}:${rate}`;
    const sample = samples.get(key) ?? { submitted, rate, students: [] };
    sample.students.push(student.name || student.username);
    samples.set(key, sample);
  }
  return Array.from(samples.values());
}

// Use conservative glyph widths so the same rows fit the browser and rasterized SVG.
export function labelWidth(label: string) {
  return Array.from(label).reduce((sum, c) => sum + (c.charCodeAt(0) < 128 ? 0.63 : 1), 0);
}

export function lossCloud(points: PointComparison[], width: number) {
  const ranked = points.filter((p) => p.lost > 0).sort((a, b) => b.lost - a.lost);
  const rows: { words: { label: string; size: number; width: number; point: PointComparison }[]; height: number; width: number }[] = [];
  const maxSize = width < 500 ? 26 : 38;
  const minLoss = ranked.at(-1)?.lost ?? 0;
  const range = (ranked[0]?.lost ?? 0) - minLoss;
  for (const point of ranked) {
    const label = `${pointName(point)} ×${point.lost}`;
    const units = labelWidth(label);
    const size = range ? 16 + (maxSize - 16) * (point.lost - minLoss) / range : maxSize;
    const span = Math.min(width, units * size + 20);
    let row = rows.find((item) => item.width + span <= width);
    if (!row) {
      row = { words: [], height: 0, width: 0 };
      rows.push(row);
    }
    row.words.push({ label, size, width: span, point });
    row.width += span;
    row.height = Math.max(row.height, size * 1.5);
  }
  // Put higher weights in the centre.
  return [...rows.filter((_, i) => i % 2).reverse(), ...rows.filter((_, i) => !(i % 2))];
}
