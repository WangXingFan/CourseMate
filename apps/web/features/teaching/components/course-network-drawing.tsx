import { useTranslations } from "next-intl";
import type { KeyboardEvent } from "react";
import type { MasteryConcept } from "@/shared/api/learning-mastery";
import type { GraphEdge } from "@/shared/api/teaching";
import { nodeStatus } from "../model/course-map";
import { type CourseNetworkLayout, networkChapterLabel, networkConnections, networkLabel, networkLabels } from "../model/course-network";

type Props = {
  layout: CourseNetworkLayout;
  concepts: Map<string, MasteryConcept>;
  edges: GraphEdge[];
  selected: string;
  search: string;
  scale: number;
  onSelect: (id: string) => void;
  onChapter: (id: string) => void;
  onFit: () => void;
};

const colors: Record<string, string> = {
  secure: "var(--success)", developing: "var(--primary)", weak: "var(--warning)", unassessed: "var(--muted-foreground)",
};

export function CourseNetworkDrawing({ layout, concepts, edges, selected, search, scale, onSelect, onChapter, onFit }: Props) {
  const t = useTranslations("teaching");
  const compact = scale * layout.extent < 190;
  const courseTitle = t("graphCourse");
  const courseWords = courseTitle.split(" ");
  const courseLines = compact ? courseWords.length > 1 ? courseWords : [courseTitle.slice(0, 3), courseTitle.slice(3)] : [courseTitle];
  const query = search.trim().toLocaleLowerCase();
  const links = networkConnections(layout, edges, selected);
  const emphasis = new Set(links.flatMap((edge) => [edge.from, edge.to]));
  if (selected) emphasis.add(selected);
  const matches = new Set([...layout.nodes.values()].filter(({ node, title }) => node && query &&
    `${node.id} ${title} ${node.description}`.toLocaleLowerCase().includes(query)).map(({ id }) => id));
  const priority = new Set([selected, ...matches, ...emphasis]);
  const context = new Set([...matches, ...emphasis]);
  for (const id of [...context]) {
    let parent = layout.nodes.get(id)?.parent;
    while (parent) { context.add(parent); parent = layout.nodes.get(parent)?.parent; }
  }
  const labels = networkLabels(layout, scale, priority);
  const activate = (event: KeyboardEvent<SVGGElement>, action: () => void) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); action(); }
  };
  return <>
    <defs><marker id="network-arrow" markerWidth={8} markerHeight={8} refX={12} refY={4} orient="auto" markerUnits="userSpaceOnUse">
      <path d="M0 0 L8 4 L0 8 Z" fill="var(--primary)" />
    </marker></defs>
    <g fill="none" stroke="var(--border)">
      {[...layout.nodes.values()].map((item) => {
        const parent = layout.nodes.get(item.parent) ?? { x: 0, y: 0 };
        const active = context.has(item.id);
        return <path key={item.id} d={`M${parent.x} ${parent.y} L${item.x} ${item.y}`}
          vectorEffect="non-scaling-stroke" stroke={active || item.kind === "chapter" ? "var(--primary)" : undefined}
          strokeWidth={active ? 1.5 : 1} opacity={query && !active ? 0.12 : active ? 0.65 : 0.5} />;
      })}
    </g>
    <g fill="none" stroke="var(--primary)" strokeWidth={2} pointerEvents="none" data-network-connections>
      {links.filter((edge) => edge.kind !== "contains").map((edge) => {
        const from = layout.nodes.get(edge.from), to = layout.nodes.get(edge.to);
        if (!from || !to) return null;
        return <path key={JSON.stringify(edge)} d={`M${from.x} ${from.y} Q${(from.x + to.x) * 0.25} ${(from.y + to.y) * 0.25} ${to.x} ${to.y}`}
          vectorEffect="non-scaling-stroke" strokeDasharray={edge.kind === "related" ? "5 5" : undefined}
          markerEnd={edge.kind === "prerequisite" ? "url(#network-arrow)" : undefined} />;
      })}
    </g>
    {[...layout.nodes.values()].sort((a, b) => Number(a.kind === "chapter") - Number(b.kind === "chapter")).map((item) => {
      const isChapter = item.kind === "chapter";
      const current = selected === item.id;
      const active = context.has(item.id);
      const status = item.node ? nodeStatus(concepts, item.node) : undefined;
      const caption = networkChapterLabel(item);
      const captionLines = compact ? caption.lines.slice(0, 1) : caption.lines;
      const captionWidth = Math.max(...captionLines.map((line) => [...line].reduce((width, char) => width + (char.charCodeAt(0) <= 255 ? 8 : 14), 0)));
      const color = colors[status ?? "unassessed"] ?? colors.unassessed;
      const radius = isChapter ? compact ? 15 : 22 : item.kind === "lesson" ? Math.min(12, Math.max(5, scale * 14)) : Math.min(6, Math.max(2, scale * 7));
      const select = () => isChapter ? onChapter(item.id) : onSelect(item.id);
      return <g key={item.id} transform={`translate(${item.x} ${item.y}) scale(${1 / scale})`}
        role="button" tabIndex={0} aria-label={item.title || t("otherChapter")} aria-current={current ? "true" : undefined}
        data-network-node={item.id} data-network-kind={item.kind} data-search-match={matches.has(item.id) || undefined}
        className="cursor-pointer outline-none focus-visible:[&>.network-focus]:opacity-100"
        opacity={query && !active ? 0.18 : selected && !active && !isChapter ? 0.4 : 1}
        onClick={select} onKeyDown={(event) => activate(event, select)}>
        <title>{item.title || t("otherChapter")}</title>
        <circle r={Math.max(14, radius + 6)} fill="transparent" />
        <circle className="network-focus" r={radius + 5} fill="none" stroke="var(--primary)" strokeWidth={2} opacity={current || matches.has(item.id) ? 1 : 0} />
        <circle r={radius} fill={isChapter ? "var(--card)" : color} stroke={isChapter ? "var(--primary)" : "var(--background)"} strokeWidth={isChapter ? 2 : 1.5} />
        {isChapter ? <>
          <text textAnchor="middle" y={5} fill="var(--primary)" fontSize={14} fontFamily="var(--font-mono)">{item.count}</text>
          <rect x={caption.x - (caption.anchor === "end" ? captionWidth : caption.anchor === "middle" ? captionWidth / 2 : 0) - 4}
            y={caption.y - 14} width={captionWidth + 8} height={captionLines.length * 19 + 3} rx={4} fill="var(--background)" />
          <text x={caption.x} y={caption.y} textAnchor={caption.anchor} fill="var(--foreground)" fontSize={14} fontWeight={500} stroke="var(--background)" strokeWidth={5} paintOrder="stroke">
            {captionLines.map((line, index) => <tspan key={index} x={caption.x} dy={index ? 19 : 0}>{line || t("otherChapter")}</tspan>)}
          </text>
        </> : labels.has(item.id) && <text x={item.x < 0 ? -16 : 16} y={5} textAnchor={item.x < 0 ? "end" : "start"}
          fill={current || matches.has(item.id) ? "var(--primary)" : "var(--foreground)"} fontSize={14}
          stroke="var(--background)" strokeWidth={5} paintOrder="stroke" data-network-label={item.id}>
          {networkLabel(item.title)}
        </text>}
      </g>;
    })}
    <g transform={`scale(${1 / scale})`} role="button" tabIndex={0} aria-label={`${t("graphCourse")} · ${t("graphFit")}`} data-network-node="course"
      className="cursor-pointer outline-none focus-visible:[&>circle]:stroke-ring" onClick={onFit} onKeyDown={(event) => activate(event, onFit)}>
      <circle r={compact ? 38 : 54} fill="var(--background)" stroke="var(--border)" />
      <circle r={compact ? 32 : 45} fill="var(--primary)" stroke="var(--primary)" strokeWidth={2} />
      <text y={5 - (courseLines.length - 1) * 8} textAnchor="middle" fill="var(--primary-foreground)" fontSize={14} fontWeight={500}>
        {courseLines.map((line, index) => <tspan key={index} x={0} dy={index ? 16 : 0}>{line}</tspan>)}
      </text>
      {!compact && <text y={74} textAnchor="middle" fill="var(--muted-foreground)" fontSize={14}>{t("graphNetwork")}</text>}
    </g>
  </>;
}
