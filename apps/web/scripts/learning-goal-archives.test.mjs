import assert from "node:assert/strict";
import { test } from "node:test";
import { archiveScope, comparePoint, percentagePointChange, scopeDifferences } from "../features/learning/model/goal-archives.ts";

function scope(rows, possible = 10) {
  const point = { number: "1.3.2", title: "Impulse", graded: rows.filter(([, , v]) => v != null).length };
  const item = { pointId: "point:1.3.2", goal: "skill", questionId: "item", stage: "lab", possible, label: "Area" };
  return archiveScope({
    roster: rows.map(([id, username, v]) => ({ id, username, rates: v == null ? {} : { "1.3.2": v } })),
    report: { points: [point], students: rows.map(([, username, v, missing = false]) => ({
      username, evidence: v == null ? [] : [{ ...item, missing }],
    })) },
  });
}

test("compare submitted matches by stable identity, keep zeros and distinguish overdue and no evidence", () => {
  const a = scope([["a", "001", 0], ["b", "002", 90], ["c", "003", 0, true], ["d", "004", null]]);
  const b = scope([["a", "new", 60], ["new", "002", 50], ["c", "003", 40], ["d", "004", 100]]);
  const result = comparePoint(a, b, "1.3.2");
  assert.equal(result.before.graded, 3);
  assert.equal(result.before.misses, 1);
  assert.equal(result.before.noRecord, 1);
  assert.equal(result.paired, 1);
  assert.equal(result.pairedBefore, 0);
  assert.equal(result.pairedAfter, 60);
  assert.equal(percentagePointChange(result.pairedBefore, result.pairedAfter), "+60");
});

test("disjoint cohorts have no paired delta and reused IDs with changed marks flag both sides", () => {
  const a = scope([["t1", "001", 50]]);
  const b = scope([["t2", "001", 90]], 20);
  const result = comparePoint(a, b, "1.3.2");
  assert.equal(result.paired, 0);
  assert.equal(percentagePointChange(result.pairedBefore, result.pairedAfter), "—");
  assert.equal(result.sharedQuestions, 1);
  assert.equal(scopeDifferences(a, b).items[0].item.possible, 10);
  assert.equal(scopeDifferences(b, a).items[0].item.possible, 20);
  assert.deepEqual(scopeDifferences(a, scope([])).points, ["Impulse"]);
  assert.equal(percentagePointChange(90, 0), "-90");
  assert.equal(percentagePointChange(null, 0), "—");
});
