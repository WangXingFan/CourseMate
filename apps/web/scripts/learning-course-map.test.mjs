import assert from "node:assert/strict";
import { test } from "node:test";
import { graphNeighbors, groupChapters, layoutCourseMap, nodeHeight, nodeWidth } from "../features/teaching/model/course-map.ts";

const nodes = [
  { id: "a", kind: "knowledge", chapter: "1", lessonId: "a" },
  { id: "b", kind: "knowledge", chapter: "1", lessonId: "b" },
  { id: "c", kind: "knowledge", chapter: "2", lessonId: "c" },
  { id: "p", kind: "problem", chapter: "", lessonId: "b" },
  { id: "extra", kind: "ability", chapter: "", lessonId: "" },
];
const edges = [
  { from: "a", to: "b", kind: "prerequisite" },
  { from: "b", to: "c", kind: "prerequisite" },
  { from: "b", to: "p", kind: "related" },
  { from: "p", to: "a", kind: "related" },
];

test("chapter layout keeps related cycles, cross-chapter links and isolated nodes without collisions", () => {
  const chapters = groupChapters(nodes);
  assert.deepEqual(chapters.map((group) => group.nodes.map((node) => node.id)), [["a", "b", "p"], ["c"], ["extra"]]);
  const map = layoutCourseMap(chapters, edges);
  assert.equal(map.items.size, nodes.length);
  assert.equal(map.links.length, edges.length);
  assert.ok(map.items.get("a").x < map.items.get("b").x);
  for (const a of map.items.values()) for (const b of map.items.values()) {
    if (a !== b) assert.ok(Math.abs(a.x - b.x) >= nodeWidth || Math.abs(a.y - b.y) >= nodeHeight);
  }
});

test("filtering clips drawing only, and details keep upstream, downstream and related nodes separate", () => {
  const [chapter] = groupChapters(nodes);
  const map = layoutCourseMap([chapter], edges);
  assert.equal(map.links.length, 3);
  assert.ok(!map.items.has("c"));
  assert.deepEqual(graphNeighbors({ nodes, edges }, "b"), {
    prerequisite: [nodes[0]], nextLesson: [nodes[2]], related: [nodes[3]],
  });
});
