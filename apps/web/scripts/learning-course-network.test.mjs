import assert from "node:assert/strict";
import { test } from "node:test";
import { layoutCourseNetwork, networkConnections, networkLabel, networkLabels } from "../features/teaching/model/course-network.ts";

const chapters = Array.from({ length: 6 }, (_, chapter) => ({
  title: `第 ${chapter + 1} 章`,
  nodes: Array.from({ length: 8 }, (_, section) => {
    const id = `lesson:${chapter}.${section}`;
    return [
      { id, lessonId: id, kind: "knowledge", title: `章节 ${chapter}.${section}` },
      ...Array.from({ length: section + 3 }, (_, point) => ({
        id: `point:${chapter}.${section}.${point}`, lessonId: id, kind: "knowledge", title: `连续时间信号与系统的频域分析 ${chapter}.${section}.${point}`,
      })),
    ];
  }).flat(),
}));

test("a dense course keeps every lesson and point with its own parent and distinct position", () => {
  const layout = layoutCourseNetwork(chapters);
  assert.equal(layout.nodes.size, chapters.flatMap((chapter) => chapter.nodes).length + chapters.length);
  for (const item of layout.nodes.values()) {
    assert.ok(Number.isFinite(item.x) && Number.isFinite(item.y));
    assert.ok(Math.abs(item.x) < layout.extent && Math.abs(item.y) < layout.extent);
    if (item.kind === "point") assert.equal(item.parent, item.node.lessonId);
    if (item.parent) assert.ok(layout.nodes.has(item.parent));
    for (const other of layout.nodes.values()) if (other.id !== item.id) {
      assert.ok(Math.hypot(item.x - other.x, item.y - other.y) > 20, `${item.id} overlaps ${other.id}`);
    }
  }
  assert.deepEqual(layoutCourseNetwork(chapters), layout);
  assert.equal(layoutCourseNetwork([]).nodes.size, 0);
});

test("cross-chapter relations appear only for the selected node and never reference hidden nodes", () => {
  const layout = layoutCourseNetwork(chapters);
  const edges = [
    { from: "point:0.0.0", to: "point:5.0.0", kind: "related" },
    { from: "lesson:0.0", to: "lesson:5.0", kind: "prerequisite" },
    { from: "missing", to: "point:0.0.0", kind: "related" },
  ];
  assert.deepEqual(networkConnections(layout, edges, ""), []);
  assert.deepEqual(networkConnections(layout, edges, "point:0.0.0"), [edges[0]]);
  assert.deepEqual(networkConnections(layoutCourseNetwork(chapters.slice(0, 1)), edges, "point:0.0.0"), []);
});

test("overview hides dense labels while zoom and search expose readable labels without changing titles", () => {
  const layout = layoutCourseNetwork(chapters);
  assert.equal(networkLabels(layout, 0.08, new Set()).size, 0);
  const selected = "point:0.0.0";
  assert.ok(networkLabels(layout, 0.85, new Set([selected])).has(selected));
  assert.ok(networkLabels(layout, 0.85, new Set()).size > 0);
  const title = layout.nodes.get(selected).title;
  assert.ok(networkLabel(title).endsWith("…"));
  assert.equal(layout.nodes.get(selected).title, title);
});
