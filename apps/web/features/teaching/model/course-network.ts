import type { GraphEdge, GraphNode } from "@/shared/api/teaching";
import type { Chapter } from "./course-map";

export type NetworkNode = {
  id: string;
  node?: GraphNode;
  title: string;
  kind: "chapter" | "lesson" | "point";
  parent: string;
  x: number;
  y: number;
  count: number;
};

// Angular space follows the number of children, so dense chapters have room to grow.
export function layoutCourseNetwork(chapters: Chapter[]) {
  const groups = chapters.map((chapter) => {
    const knowledge = chapter.nodes.filter((node) => node.kind === "knowledge");
    const sections = knowledge.filter((node) => !node.id.startsWith("point:"));
    const points = knowledge.filter((node) => node.id.startsWith("point:"));
    const sectionsById = new Set(sections.map((node) => node.id));
    const branches = sections.map((node) => ({ node, points: points.filter((point) => point.lessonId === node.id) }));
    for (const node of points.filter((point) => !sectionsById.has(point.lessonId))) branches.push({ node, points: [] });
    return { chapter, branches, weight: Math.max(8, branches.reduce((sum, branch) => sum + Math.max(3, branch.points.length + 1), 0)) };
  }).filter((group) => group.branches.length);
  const total = groups.reduce((sum, group) => sum + group.weight, 0);
  const radius = Math.max(740, total * 42 / (2 * Math.PI));
  const nodes = new Map<string, NetworkNode>();
  const place = (item: Omit<NetworkNode, "x" | "y">, angle: number, distance: number) => {
    nodes.set(item.id, { ...item, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance });
  };
  let start = -Math.PI / 2;
  for (const { chapter, branches, weight } of groups) {
    const span = weight / total * Math.PI * 2;
    const gap = Math.min(0.12, span * 0.12);
    const chapterID = `chapter:${chapter.title}`;
    const count = branches.reduce((sum, branch) => sum + branch.points.length + (branch.node.id.startsWith("point:") ? 1 : 0), 0);
    place({ id: chapterID, title: chapter.title, kind: "chapter", parent: "", count }, start + span / 2, radius * 0.43);
    const branchWeight = branches.reduce((sum, branch) => sum + Math.max(3, branch.points.length + 1), 0);
    let cursor = start + gap;
    for (const branch of branches) {
      const slice = Math.max(3, branch.points.length + 1) / branchWeight * (span - 2 * gap);
      const { node, points } = branch;
      place({ id: node.id, node, title: node.title, kind: node.id.startsWith("point:") ? "point" : "lesson", parent: chapterID, count: points.length }, cursor + slice / 2, radius * 0.72);
      points.forEach((point, index) => {
        place({ id: point.id, node: point, title: point.title, kind: "point", parent: node.id, count: 0 },
          cursor + slice * (index + 0.5) / points.length, radius + (index % 2) * 64);
      });
      cursor += slice;
    }
    start += span;
  }
  return { nodes, extent: radius + 200 };
}

export type CourseNetworkLayout = ReturnType<typeof layoutCourseNetwork>;

export function networkConnections(layout: CourseNetworkLayout, edges: GraphEdge[], selected: string) {
  return edges.filter((edge) => (edge.from === selected || edge.to === selected) &&
    layout.nodes.has(edge.from) && layout.nodes.has(edge.to));
}

export function networkLabel(title: string, limit = 14) {
  let result = "", width = 0;
  for (const char of title) {
    width += char.charCodeAt(0) <= 255 ? 0.55 : 1;
    if (width > limit) return `${result}…`;
    result += char;
  }
  return result;
}

export function networkChapterLabel(node: NetworkNode) {
  const angle = Math.atan2(node.y, node.x), horizontal = Math.cos(angle), vertical = Math.sin(angle);
  const x = horizontal > 0.25 ? 36 : horizontal < -0.25 ? -36 : 0;
  const y = vertical > 0.5 ? 42 : vertical < -0.5 ? -48 : 0;
  const [number, ...title] = node.title.split(" ");
  const lines = title.length ? [number, networkLabel(title.join(" "), 12)] : [networkLabel(node.title, 12)];
  return { x, y, anchor: x > 0 ? "start" : x < 0 ? "end" : "middle", lines } as const;
}

// Labels stay at screen size. Reserve their rectangles before showing less important ones.
export function networkLabels(layout: CourseNetworkLayout, scale: number, priority: Set<string>) {
  const boxes = [{ left: -58, right: 58, top: -54, bottom: 76 }];
  const labels = new Set<string>();
  for (const node of layout.nodes.values()) if (node.kind === "chapter") {
    const caption = networkChapterLabel(node);
    const x = node.x * scale + caption.x, y = node.y * scale + caption.y;
    boxes.push({ left: node.x * scale - 26, right: node.x * scale + 26, top: node.y * scale - 26, bottom: node.y * scale + 26 });
    boxes.push({ left: x + (caption.x > 0 ? 0 : caption.x < 0 ? -170 : -85), right: x + (caption.x > 0 ? 170 : caption.x < 0 ? 0 : 85), top: y - 14, bottom: y + 24 });
  }
  const candidates = [...layout.nodes.values()].filter((node) => node.kind !== "chapter" &&
    (priority.has(node.id) || scale >= (node.kind === "lesson" ? 0.36 : 0.7)));
  const ranks = new Map([...priority].map((id, index) => [id, index]));
  candidates.sort((a, b) => (ranks.get(a.id) ?? priority.size) - (ranks.get(b.id) ?? priority.size) || Number(a.kind === "point") - Number(b.kind === "point"));
  for (const node of candidates) {
    const width = [...networkLabel(node.title)].reduce((sum, char) => sum + (char.charCodeAt(0) <= 255 ? 8 : 14), 0);
    const x = node.x * scale, y = node.y * scale;
    const box = { left: x + (node.x < 0 ? -width - 16 : 16), right: x + (node.x < 0 ? -16 : width + 16), top: y - 11, bottom: y + 11 };
    if (boxes.some((other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) continue;
    boxes.push(box);
    labels.add(node.id);
  }
  return labels;
}
