import type { CourseGraph, GraphEdge, GraphNode } from "@/shared/api/teaching";
import type { MasteryConcept } from "@/shared/api/learning-mastery";

export const graphKinds = ["knowledge", "problem", "ability", "ethics"] as const;
export type Chapter = { title: string; nodes: GraphNode[] };

export function chapterProgress(nodes: GraphNode[], concepts: Map<string, MasteryConcept>) {
  const ids = new Set(nodes.filter((node) => node.kind === "knowledge" && node.lessonId).map((node) => node.lessonId));
  const statuses = Array.from(ids, (id) => concepts.get(`lesson:${id}`)?.status).filter(Boolean);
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
  const status = new Map(graph.nodes.filter((n) => n.kind === "knowledge").map((n) => [n.id, concepts.get(`lesson:${n.lessonId}`)?.status]));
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
    if (edge.kind === "prerequisite" && membership.get(edge.from) === membership.get(edge.to)) parents.set(edge.to, edge.from);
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
  let width = 0;
  let top = margin;
  for (const chapter of chapters) {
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
      width = Math.max(width, x + nodeWidth + margin);
      return item;
    }
    const branches = (children.get(undefined) ?? []).map((node) => place(node, margin + chapterWidth + gap, top + rowHeight / 2));
    if (branches.length) hubs.push({ x: margin, y: (branches[0].y + branches[branches.length - 1].y) / 2, chapter, branches });
    top = Math.max(...nextRow.values()) - rowHeight / 2 + gap;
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
