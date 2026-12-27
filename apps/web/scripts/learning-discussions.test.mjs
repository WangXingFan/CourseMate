import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

const source = readFileSync(new URL("../features/classrooms/model/discussions.ts", import.meta.url), "utf8");
const { makeGroups, moveMember, roomStats } = await import(
  `data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(source)).toString("base64")}`
);

test("42 students form nine balanced groups, including students with no survey", () => {
  const ids = Array.from({ length: 42 }, (_, i) => String(i));
  const survey = { diagnostics: [], students: ids.slice(0, 34).map((id, i) => ({
    student: { id }, submission: { answers: { tools: { choices: [i < 9 ? i % 5 : 5] } } },
  })) };
  for (const groups of [makeGroups(ids, 5), makeGroups(ids, 5, survey)]) {
    assert.deepEqual(groups.map((g) => g.length).sort(), [4, 4, 4, 5, 5, 5, 5, 5, 5]);
    assert.deepEqual(groups.flat().sort(), [...ids].sort());
  }
  assert.ok(makeGroups(ids, 5, survey).every((g) => g.filter((id) => Number(id) < 9).length === 1));
});

test("moving members and replacing a leader preserves the roster", () => {
  const groups = [["a", "b"], ["c"]];
  const moved = moveMember(groups, "b", 1);
  assert.deepEqual(moveMember(moved, "b", 1, true), [["a"], ["b", "c"]]);
  assert.deepEqual(moveMember(moved, "a", 1), [["c", "b", "a"]]);
  assert.deepEqual(groups, [["a", "b"], ["c"]]);
});

test("participation excludes teacher feedback and distinguishes individual and group completion", () => {
  const room = { discussion: { mode: "both" }, groups: [{ number: 2, members: [{ id: "a" }, { id: "b" }] }], posts: [
    { group: 2, kind: "opinion", author: "a" }, { group: 2, kind: "conclusion", author: "a" },
    { group: 2, kind: "comment", author: "" }, { group: 2, kind: "review", author: "", target: "b", score: 0 },
    { group: 1, kind: "conclusion", author: "" },
    { group: 2, kind: "peer_review", author: "a", score: 80 },
    { group: 2, kind: "group_review", author: "", score: 90 },
  ] };
  const stats = roomStats(room);
  assert.equal(stats.active, 1);
  assert.equal(stats.submitted, 1);
  assert.equal(stats.groups[0].messages.length, 3);
  assert.deepEqual(stats.members.map(({ complete, count }) => [complete, count]), [[true, 2], [false, 0]]);
  assert.equal(stats.members[1].review.score, 0);
  assert.ok(roomStats({ ...room, discussion: { mode: "group" } }).members.every((m) => m.complete));
});
