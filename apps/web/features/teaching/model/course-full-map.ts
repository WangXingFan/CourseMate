import type { GraphEdge, GraphNode } from "@/shared/api/teaching";
import type { Chapter } from "./course-map";

export type FullMapItem = { node: GraphNode; x: number; y: number; width: number; height: number; number: string; lines: string[] };
type FullMapSection = { node: GraphNode; x: number; y: number; lines: string[] };
type FullMapPanel = { title: string; x: number; y: number; width: number; height: number; count: number; sections: FullMapSection[] };

// Approximate text width in ems, keeping full titles in the vector export.
export function wrapMapText(text: string, units: number) {
  const lines: string[] = [];
  let line = "", width = 0;
  for (const letter of text) {
    const next = letter.charCodeAt(0) <= 255 ? 0.55 : 1;
    if (line && width + next > units) { lines.push(line); line = ""; width = 0; }
    line += letter;
    width += next;
  }
  if (line) lines.push(line);
  return lines;
}

// Four equal-width chapter columns. Lesson headings contain their points;
// relationships are drawn only for the selected item.
export function layoutFullCourse(chapters: Chapter[]) {
  const margin = 28, panelWidth = 620, panelGap = 24, inset = 20, pointGap = 12;
  const pointWidth = (panelWidth - inset * 2 - pointGap) / 2;
  const items = new Map<string, FullMapItem>();
  const sections = new Map<string, FullMapSection>();
  const panels: FullMapPanel[] = [];
  for (const chapter of chapters) {
    const points = chapter.nodes.filter((node) => node.kind === "knowledge" && node.id.startsWith("point:"));
    if (!points.length) continue;
    const x = margin + panels.length * (panelWidth + panelGap);
    const panel: FullMapPanel = { title: chapter.title, x, y: 96, width: panelWidth, height: 0, count: points.length, sections: [] };
    let y = panel.y + 92;
    const byLesson = new Map<string, GraphNode[]>();
    for (const point of points) {
      const list = byLesson.get(point.lessonId) ?? [];
      if (!byLesson.has(point.lessonId)) byLesson.set(point.lessonId, list);
      list.push(point);
    }
    for (const [id, members] of byLesson) {
      const node = chapter.nodes.find((entry) => entry.id === id);
      if (node) {
        const lines = wrapMapText(node.title, 30);
        const section = { node, x: x + inset, y, lines };
        sections.set(id, section);
        panel.sections.push(section);
        y += Math.max(34, lines.length * 22 + 10);
      }
      for (let i = 0; i < members.length; i += 2) {
        let rowHeight = 0;
        for (const [column, point] of members.slice(i, i + 2).entries()) {
          const number = point.id.slice(6);
          const title = point.title.startsWith(`${number} `) ? point.title.slice(number.length + 1) : point.title;
          const lines = wrapMapText(title, (pointWidth - 82) / 16);
          const height = Math.max(48, lines.length * 21 + 16);
          items.set(point.id, { node: point, x: x + inset + column * (pointWidth + pointGap), y, width: pointWidth, height, number, lines });
          rowHeight = Math.max(rowHeight, height);
        }
        y += rowHeight + pointGap;
      }
      y += 16;
    }
    panel.height = y - panel.y;
    panels.push(panel);
  }
  const height = Math.max(300, ...panels.map((panel) => panel.y + panel.height + margin));
  for (const panel of panels) panel.height = height - panel.y - margin;
  return { items, sections, panels, width: Math.max(640, margin * 2 + panels.length * (panelWidth + panelGap) - panelGap), height };
}

export type FullCourseLayout = ReturnType<typeof layoutFullCourse>;

export function fullMapConnections(layout: FullCourseLayout, edges: GraphEdge[], selected: string) {
  const position = (id: string) => {
    const item = layout.items.get(id);
    if (item) return { x: item.x, y: item.y, width: item.width, height: item.height };
    const section = layout.sections.get(id);
    return section ? { ...section, width: 580, height: 28 } : undefined;
  };
  return edges.flatMap((edge) => {
    if (edge.from !== selected && edge.to !== selected) return [];
    const from = position(edge.from), to = position(edge.to);
    if (!from || !to) return [];
    const right = to.x >= from.x;
    const startX = from.x + (right ? from.width : 0), startY = from.y + from.height / 2;
    const endX = to.x + (right ? 0 : to.width), endY = to.y + to.height / 2;
    const bend = Math.max(45, Math.abs(endX - startX) / 2) * (right ? 1 : -1);
    return [{ edge, path: `M${startX} ${startY} C${startX + bend} ${startY} ${endX - bend} ${endY} ${endX} ${endY}` }];
  });
}
