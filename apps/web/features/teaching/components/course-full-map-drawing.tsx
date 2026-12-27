import type { KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import type { MasteryConcept } from "@/shared/api/learning-mastery";
import type { GraphEdge } from "@/shared/api/teaching";
import { fullMapConnections, type FullCourseLayout } from "../model/course-full-map";

type Props = {
  layout: FullCourseLayout;
  concepts: Map<string, MasteryConcept>;
  selected: string;
  search: string;
  edges: GraphEdge[];
  onSelect: (id: string) => void;
};

const statusColors: Record<string, string> = {
  secure: "var(--success)", developing: "var(--primary)", weak: "var(--warning)", unassessed: "var(--muted-foreground)",
};

export function CourseFullMapDrawing({ layout, concepts, selected, search, edges, onSelect }: Props) {
  const t = useTranslations("teaching");
  const m = useTranslations("learning.mastery");
  const query = search.trim().toLocaleLowerCase();
  const links = fullMapConnections(layout, edges, selected);
  const neighbors = new Set(links.flatMap(({ edge }) => [edge.from, edge.to]));
  const activate = (event: KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(id); }
  };
  return <>
    <defs><marker id="full-course-arrow" markerWidth={8} markerHeight={8} refX={7} refY={4} orient="auto" markerUnits="userSpaceOnUse">
      <path d="M0 0 L8 4 L0 8 Z" fill="context-stroke" />
    </marker></defs>
    <rect width={layout.width} height={layout.height} fill="var(--background)" />
    <text x={28} y={43} fill="var(--foreground)" fontSize={30} fontFamily="var(--font-display)">{t("graphCourse")} · {t("graphFull")}</text>
    <text x={layout.width - 28} y={43} textAnchor="end" fill="var(--muted-foreground)" fontSize={18}>{t("graphPointCount", { count: layout.items.size })}</text>
    <line x1={28} y1={66} x2={layout.width - 28} y2={66} stroke="var(--border)" />
    {!!concepts.size && ["secure", "developing", "weak", "unassessed"].map((status, index) => <g key={status}>
      <circle cx={34 + index * 190} cy={82} r={4} fill={statusColors[status]} />
      <text x={46 + index * 190} y={87} fill="var(--muted-foreground)" fontSize={14}>{m(`status.${status}`)}</text>
    </g>)}
    {layout.panels.map((panel) => <g key={panel.title}>
      <rect x={panel.x} y={panel.y} width={panel.width} height={panel.height} rx={10} fill="var(--card)" stroke="var(--border)" />
      <rect x={panel.x + 20} y={panel.y + 23} width={3} height={38} fill="var(--primary)" />
      <text x={panel.x + 35} y={panel.y + 43} fill="var(--foreground)" fontSize={23} fontFamily="var(--font-display)">{panel.title || t("otherChapter")}</text>
      <text x={panel.x + 35} y={panel.y + 67} fill="var(--muted-foreground)" fontSize={14}>{t("graphPointCount", { count: panel.count })}</text>
      {panel.sections.map(({ node, x, y, lines }) => <g key={node.id} role="button" tabIndex={0} aria-label={node.title} aria-current={selected === node.id ? "true" : undefined}
        data-full-section={node.id} className="cursor-pointer outline-none focus-visible:[&>rect]:stroke-ring"
        onClick={() => onSelect(node.id)} onKeyDown={(event) => activate(event, node.id)}>
        <title>{node.title}</title>
        <rect x={x - 5} y={y - 5} width={panel.width - 30} height={lines.length * 22 + 6} rx={4} fill={selected === node.id ? "var(--accent)" : "transparent"} stroke={selected === node.id ? "var(--primary)" : "transparent"} />
        <text x={x} y={y + 15} fill="var(--primary)" fontSize={17}>
          {lines.map((line, index) => <tspan key={index} x={x} dy={index ? 22 : 0}>{line}</tspan>)}
        </text>
      </g>)}
    </g>)}
    {Array.from(layout.items, ([id, point]) => {
      const current = id === selected;
      const status = concepts.get(id)?.status;
      const match = !!query && `${id} ${point.node.title} ${point.node.description}`.toLocaleLowerCase().includes(query);
      const color = status ? statusColors[status] ?? statusColors.unassessed : "var(--border)";
      return <g key={id} role="button" tabIndex={0} aria-label={point.node.title} aria-current={current ? "true" : undefined}
        data-full-point={id} data-search-match={match || undefined}
        className="cursor-pointer outline-none hover:[&>rect]:stroke-primary focus-visible:[&>rect]:stroke-ring"
        onClick={() => onSelect(id)} onKeyDown={(event) => activate(event, id)}>
        <title>{point.node.title}{status ? ` · ${m(`status.${status === "secure" || status === "developing" || status === "weak" ? status : "unassessed"}`)}` : ""}</title>
        <rect x={point.x} y={point.y} width={point.width} height={point.height} rx={6}
          fill={current || match ? "var(--accent)" : "var(--background)"}
          stroke={current || match || neighbors.has(id) ? "var(--primary)" : "var(--border)"} strokeWidth={current ? 3 : match || neighbors.has(id) ? 2 : 1} />
        <text x={point.x + 10} y={point.y + 26} fill="var(--muted-foreground)" fontSize={14} fontFamily="var(--font-mono)">{point.number}</text>
        <text x={point.x + 76} y={point.y + 25} fill="var(--foreground)" fontSize={16}>
          {point.lines.map((line, index) => <tspan key={index} x={point.x + 76} dy={index ? 21 : 0}>{line}</tspan>)}
        </text>
        <circle cx={point.x + point.width - 10} cy={point.y + 11} r={3} fill={color} />
      </g>;
    })}
    {links.length > 0 && <g fill="none" stroke="var(--primary)" strokeWidth={2.5} pointerEvents="none" data-full-connections>
      {links.map(({ edge, path }) => <path key={JSON.stringify(edge)} d={path} opacity={0.75} strokeDasharray={edge.kind === "related" ? "7 5" : undefined}
        markerEnd={edge.kind === "related" ? undefined : "url(#full-course-arrow)"} />)}
    </g>}
  </>;
}
