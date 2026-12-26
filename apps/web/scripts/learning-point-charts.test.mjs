import assert from "node:assert/strict";
import { test } from "node:test";
import { lossCloud, scatterSamples, weeklySeries } from "../features/learning/model/point-charts.ts";

test("weekly lines leave gaps for absent Mondays and missing point scores, including across years", () => {
  const { weeks, series } = weeklySeries([
    { weekly: { "2027-01-11": 0, "2026-12-21": 85, "2026-12-28": 75, "2027-01-25": 61 } },
    { weekly: { "2027-01-18": 55 } },
  ]);
  assert.deepEqual(weeks.map((w) => w.offset), [0, 1, 3, 4, 5]);
  assert.deepEqual(series[0].samples.map((s) => [s.start, s.value]), [[true, 85], [false, 75], [true, 0], [true, 61]]);
});

test("scatter counts coincident scores including zero submissions, and skips ungraded students", () => {
  const zero = { "1.3.2": { rate: 0, submitted: 0 } };
  const results = scatterSamples([{ name: "A", scores: zero }, { username: "B", scores: zero }, { name: "C", scores: {} }], "1.3.2");
  assert.deepEqual(results, [{ rate: 0, submitted: 0, students: ["A", "B"] }]);
});

test("loss cloud keeps all positive frequencies with readable, weighted labels", () => {
  const points = [0, 2, 18, 6].map((lost, i) => ({ title: `1.3.${i} · 题目${i}`, lost }));
  const rows = lossCloud(points, 332);
  const words = rows.flatMap((r) => r.words).sort((a, b) => b.size - a.size);
  assert.deepEqual(words.map((w) => w.point.lost), [18, 6, 2]);
  assert.equal(words[0].label, "题目2 ×18");
  assert.ok(rows.every((r) => r.width <= 332));
});
