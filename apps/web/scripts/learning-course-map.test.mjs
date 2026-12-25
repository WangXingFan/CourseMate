import assert from "node:assert/strict";
import { test } from "node:test";
import { chapterProgress, chapterWidth, lessonStatus, pointGraph, nodeStatus, graphNeighbors, groupChapters, layoutCourseMap, nodeHeight, nodeWidth, suggestedLesson } from "../features/teaching/model/course-map.ts";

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

test("sections expand into independent points without modifying the teacher graph", () => {
  const base = { nodes, edges };
  const points = ["point:1.3.1", "point:1.3.2"].map((id, i, ids) => ({ id, title: id, canPractice: true, relatedIds: [ids[1-i]] }));
  const copy = pointGraph(base, [{ id: "a", points }], "review", "practice");
  assert.equal(base.nodes.length, 5);
  assert.equal(copy.edges.length, edges.length + 3);
  const mastery = new Map(points.map(({ id }, i) => [id, { lessonId: "a", status: i ? "weak" : "secure" }]));
  assert.equal(nodeStatus(mastery, copy.nodes[1]), "secure");
  assert.equal(nodeStatus(mastery, copy.nodes[0]), "weak");
  assert.match(copy.nodes[2].resources[0].url, /point=point%3A1.3.2/);
  assert.equal(layoutCourseMap(groupChapters(copy.nodes), copy.edges).items.size, 7);
});

test("chapter layout keeps related cycles, cross-chapter links and isolated nodes without collisions", () => {
  const chapters = groupChapters(nodes);
  assert.deepEqual(chapters.map((group) => group.nodes.map((node) => node.id)), [["a", "b", "p"], ["c"], ["extra"]]);
  const map = layoutCourseMap(chapters, edges);
  assert.equal(map.items.size, nodes.length);
  assert.equal(map.links.length, edges.length);
  assert.deepEqual(map.links.filter((link) => link.crossChapter).map((link) => link.edge), [edges[1]]);
  assert.ok(map.items.get("a").x < map.items.get("b").x);
  for (const a of map.items.values()) for (const b of map.items.values()) {
    if (a !== b) assert.ok(Math.abs(a.x - b.x) >= nodeWidth || Math.abs(a.y - b.y) >= nodeHeight);
  }
});

test("chapter mastery counts unique assessed and unassessed points, excluding other graph layers", () => {
  const mastery = new Map([["point:a1", { lessonId: "a", status: "secure" }], ["point:a2", { lessonId: "a", status: "developing" }], ["point:b", { lessonId: "b", status: "weak" }], ["point:c", { lessonId: "c", status: "unassessed" }]]);
  const summary = chapterProgress([...nodes, { ...nodes[0], id: "copy" }], mastery);
  assert.deepEqual(summary, { statuses: ["secure", "developing", "weak", "unassessed"], total: 4, secure: 1, weak: 1 });
  assert.equal(chapterProgress(nodes, new Map()).total, 0);
  assert.equal(lessonStatus(mastery, "a"), "developing");
  assert.equal(lessonStatus(mastery, "extra"), undefined);
});

test("the two appendix trees share a row even with different lesson counts", () => {
  const appendix = (title, count) => ({
    title, nodes: Array.from({ length: count }, (_, i) => ({ id: `${title}.${i + 1}` })),
  });
  const a = appendix("附录A 公式与变换对总表", 7);
  const b = appendix("附录B 解题方法与易错点", 10);
  const map = layoutCourseMap([a, b], []);
  const [left, right] = map.hubs;
  assert.equal(left.y, right.y);
  assert.ok(left.branches.every((point) => point.x + nodeWidth < right.x));
  assert.ok(right.branches.every((point) => point.x > right.x + chapterWidth));
  assert.equal(map.height, layoutCourseMap([b], []).height);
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

test("next lesson needs evidence for every prerequisite and skips completed lessons", () => {
  const graph = { nodes, edges: [...edges, { from: "a", to: "c", kind: "prerequisite" }] };
  const mastery = new Map([["point:b", { lessonId: "b", status: "secure" }], ["point:c", { lessonId: "c", status: "unassessed" }]]);
  const next = () => suggestedLesson(graph, graphNeighbors(graph, "b").nextLesson, mastery);
  assert.equal(next(), undefined);
  mastery.set("point:a", { lessonId: "a", status: "secure" });
  assert.equal(next()?.id, "c");
  mastery.set("point:c", { lessonId: "c", status: "secure" });
  assert.equal(next(), undefined);
});
