import type { LearningCourseData } from "@/shared/api/learning-types";
import type { CourseGraph, GraphEdge, GraphNode } from "@/shared/api/teaching";
import type { MasteryConcept } from "@/shared/api/learning-mastery";

export const graphKinds = ["knowledge", "problem", "ability", "ethics"] as const;
export type Chapter = { title: string; nodes: GraphNode[] };

// Point nodes are derived from the curriculum. Only the source graph is editable.
export function pointGraph(graph: CourseGraph, lessons: LearningCourseData["lessons"], review: string, practice: string) {
  const catalog = new Map(lessons.map((item) => [item.id, item]));
  const nodes: GraphNode[] = [];
  const edges = [...graph.edges];
  const seen = new Set(graph.nodes.map((item) => item.id));
  for (const section of graph.nodes) {
    nodes.push(section);
    if (section.kind !== "knowledge" || section.id !== section.lessonId) continue;
    for (const point of catalog.get(section.lessonId)?.points ?? []) {
      if (seen.has(point.id)) continue;
      seen.add(point.id);
      const id = encodeURIComponent(point.id);
      const resources = [{ title: review, url: `/learn/knowledge?lesson=${section.lessonId}&point=${id}`, source: section.title }];
      if (point.canPractice) resources.push({ title: practice, url: `/learn/practice?concept=${id}`, source: section.title });
      const title = point.kind === "extension" ? point.title : `${point.id.slice(6)} ${point.title}`;
      nodes.push({ ...section, id: point.id, title, description: point.summary, resources });
      edges.push({ from: section.id, to: point.id, kind: "contains" });
      for (const other of point.relatedIds) {
        if (other !== point.id && seen.has(other)) edges.push({ from: other, to: point.id, kind: "related" });
      }
    }
  }
  return { ...graph, nodes, edges };
}

// The full-course atlas includes every catalog point even when an older
// teacher graph has not yet included its parent lesson.
export function fullCourseGraph(graph: CourseGraph, lessons: LearningCourseData["lessons"], review: string, practice: string) {
  const ids = new Set(graph.nodes.map((node) => node.id));
  const missing = lessons.filter((lesson) => lesson.points.length && !ids.has(lesson.id)).map((lesson) => ({
    id: lesson.id, kind: "knowledge", title: `${lesson.number} ${lesson.title}`, chapter: lesson.chapter,
    lessonId: lesson.id, description: "", resources: [],
  }));
  const result = pointGraph({ ...graph, nodes: [...graph.nodes, ...missing] }, lessons, review, practice);
  const available = new Set(result.nodes.map((node) => node.id));
  const related = new Set(result.edges.filter((edge) => edge.kind === "related").map((edge) => [edge.from, edge.to].sort().join("|")));
  for (const lesson of lessons) for (const point of lesson.points) for (const other of point.relatedIds) {
    const key = [point.id, other].sort().join("|");
    if (point.id === other || !available.has(other) || related.has(key)) continue;
    related.add(key);
    result.edges.push({ from: point.id, to: other, kind: "related" });
  }
  return result;
}

export function nodeStatus(concepts: Map<string, MasteryConcept>, node: GraphNode) {
  return node.id.startsWith("point:") ? concepts.get(node.id)?.status : lessonStatus(concepts, node.lessonId);
}

export function lessonPoints(concepts: Map<string, MasteryConcept>, id: string) {
  return Array.from(concepts.values()).filter((item) => item.lessonId === id);
}

export function lessonStatus(concepts: Map<string, MasteryConcept>, id: string) {
  const points = lessonPoints(concepts, id);
  if (!points.length) return undefined;
  if (points.some((item) => item.status === "weak")) return "weak";
  if (points.every((item) => item.status === "secure")) return "secure";
  return points.some((item) => item.status !== "unassessed") ? "developing" : "unassessed";
}

export function chapterProgress(nodes: GraphNode[], concepts: Map<string, MasteryConcept>) {
  const ids = new Set(nodes.filter((node) => node.kind === "knowledge" && node.lessonId).map((node) => node.lessonId));
  const statuses = Array.from(concepts.values()).filter((item) => ids.has(item.lessonId)).map((item) => item.status);
  const secure = statuses.filter((status) => status === "secure").length;
  const weak = statuses.filter((status) => status === "weak").length;
  return { statuses, total: statuses.length, secure, weak };
}

export function groupChapters(nodes: GraphNode[]): Chapter[] {
  const lessons = new Map(nodes.filter((n) => n.kind === "knowledge" && n.lessonId && n.chapter).map((n) => [n.lessonId, n.chapter]));
  const chapters = new Map<string, GraphNode[]>();
  for (const node of nodes) {
    const chapter = node.chapter || lessons.get(node.lessonId) || "";
    const group = chapters.get(chapter);
    if (group) group.push(node);
    else chapters.set(chapter, [node]);
  }
  return Array.from(chapters, ([title, items]) => ({ title, nodes: items }));
}

export function graphNeighbors(graph: CourseGraph, id: string) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const groups: Record<"prerequisite" | "nextLesson" | "related", GraphNode[]> = { prerequisite: [], nextLesson: [], related: [] };
  for (const edge of graph.edges) {
    if (edge.from !== id && edge.to !== id) continue;
    const other = nodes.get(edge.from === id ? edge.to : edge.from);
    const kind = edge.kind === "related" ? "related" : edge.to === id ? "prerequisite" : "nextLesson";
    if (other && !groups[kind].includes(other)) groups[kind].push(other);
  }
  return groups;
}

export function suggestedLesson(graph: CourseGraph, candidates: GraphNode[], concepts: Map<string, MasteryConcept>) {
  const status = new Map(graph.nodes.filter((n) => n.kind === "knowledge").map((n) => [n.id, nodeStatus(concepts, n)]));
  return candidates.find((candidate) => status.get(candidate.id) && status.get(candidate.id) !== "secure" &&
    graph.edges.every((edge) => edge.kind !== "prerequisite" || edge.to !== candidate.id || status.get(edge.from) === "secure"));
}

export const nodeWidth = 202;
export const nodeHeight = 84;
export const chapterWidth = 184;
export const chapterHeight = 104;
const gap = 54;
const rowHeight = nodeHeight + 30;
const margin = 40;
type Point = { x: number; y: number };
type MapItem = Point & { node: GraphNode; chapter: Chapter };

// Use one parent per node for placement only. All visible edges are drawn,
// including extra prerequisites and connections across chapters.
export function layoutCourseMap(chapters: Chapter[], edges: GraphEdge[]) {
  const membership = new Map(chapters.flatMap((chapter) => chapter.nodes.map((node) => [node.id, chapter] as const)));
  const parents = new Map<string, string>();
  const visible = edges.filter((edge) => membership.has(edge.from) && membership.has(edge.to));
  for (const edge of visible) {
    if ((edge.kind === "prerequisite" || edge.kind === "contains") && membership.get(edge.from) === membership.get(edge.to)) parents.set(edge.to, edge.from);
  }
  for (const edge of visible) {
    if (edge.kind !== "related" || parents.has(edge.to) || membership.get(edge.from) !== membership.get(edge.to)) continue;
    // A related edge, unlike a prerequisite, can point back to an ancestor.
    let ancestor: string | undefined = edge.from;
    while (ancestor && ancestor !== edge.to) ancestor = parents.get(ancestor);
    if (!ancestor) parents.set(edge.to, edge.from);
  }

  const items = new Map<string, MapItem>();
  const hubs: (Point & { chapter: Chapter; branches: MapItem[] })[] = [];
  function placeChapter(chapter: Chapter, left: number, top: number) {
    let right = left + chapterWidth;
    const points: MapItem[] = [];
    const children = new Map<string | undefined, GraphNode[]>();
    for (const node of chapter.nodes) {
      const parent = parents.get(node.id);
      const siblings = children.get(parent);
      if (siblings) siblings.push(node);
      else children.set(parent, [node]);
    }
    // Reserve space per column so a wide branch doesn't leave empty rows
    // under all of its ancestors.
    const nextRow = new Map<number, number>();
    function place(node: GraphNode, x: number, minY: number): MapItem {
      const start = Math.max(minY, nextRow.get(x) ?? 0);
      const next = children.get(node.id)?.map((child) => place(child, x + nodeWidth + gap, start));
      const y = next ? (next[0].y + next[next.length - 1].y) / 2 : start;
      nextRow.set(x, y + rowHeight);
      const item = { node, chapter, x, y };
      items.set(node.id, item);
      points.push(item);
      right = Math.max(right, x + nodeWidth);
      return item;
    }
    const branches = (children.get(undefined) ?? []).map((node) => place(node, left + chapterWidth + gap, top + rowHeight / 2));
    const hub = { x: left, y: (branches[0].y + branches[branches.length - 1].y) / 2, chapter, branches };
    hubs.push(hub);
    return { hub, points, right, bottom: Math.max(...nextRow.values()) - rowHeight / 2 };
  }

  let width = 0;
  let top = margin;
  for (let i = 0; i < chapters.length; i++) {
    const first = placeChapter(chapters[i], margin, top);
    const row = [first];
    if (/^(?:附录|Appendix)\s*A\b/i.test(chapters[i].title) && /^(?:附录|Appendix)\s*B\b/i.test(chapters[i + 1]?.title ?? "")) {
      i++;
      row.push(placeChapter(chapters[i], first.right + 2 * gap, top));
    }
    // Align the two appendix hubs while keeping each tree's internal spacing.
    const center = Math.max(...row.map((tree) => tree.hub.y));
    for (const tree of row) {
      const shift = center - tree.hub.y;
      tree.hub.y = center;
      if (shift) for (const point of tree.points) point.y += shift;
      width = Math.max(width, tree.right + margin);
      top = Math.max(top, tree.bottom + shift + gap);
    }
  }
  const links = visible.flatMap((edge) => {
    const from = items.get(edge.from);
    const to = items.get(edge.to);
    return from && to ? [{ edge, crossChapter: from.chapter !== to.chapter, path: connectionPath(from, to) }] : [];
  });
  const firstColumn = margin + chapterWidth + gap + nodeWidth;
  return { items, hubs, links, width, height: top - gap + margin, firstColumn };
}

export function branchPath(x: number, y: number, to: Point) {
  const mid = (x + to.x) / 2;
  return `M${x} ${y} C${mid} ${y} ${mid} ${to.y} ${to.x} ${to.y}`;
}

function connectionPath(from: MapItem, to: MapItem) {
  const x = from.x + nodeWidth;
  if (from.chapter === to.chapter && to.x === x + gap) return branchPath(x, from.y, to);
  // Route long connections through the gaps between columns and rows.
  const direction = to.y >= from.y ? 1 : -1;
  const lane = to.y - direction * rowHeight / 2;
  const exit = x + gap / 2;
  const entry = to.x - gap / 2;
  return `M${x} ${from.y} C${exit} ${from.y} ${exit} ${from.y} ${exit} ${from.y + direction * 24} V${lane} H${entry} V${to.y - direction * 24} Q${entry} ${to.y} ${to.x} ${to.y}`;
}
