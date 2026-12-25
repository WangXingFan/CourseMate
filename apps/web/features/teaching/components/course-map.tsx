import { ArrowLeft, MapPin, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GraphEdge } from "@/shared/api/teaching";
import { branchPath, chapterHeight, chapterProgress, chapterWidth, layoutCourseMap, nodeStatus, nodeHeight, nodeWidth } from "../model/course-map";
import { type GraphView, MasteryMark, nodeColors, nodeIcons } from "./course-graph-nodes";
import { CourseMinimap } from "./course-minimap";
import { ChapterWave, mapGrid, MasteryLegend } from "./course-overview";

type MapProps = GraphView & { edges: GraphEdge[]; onOverview: () => void; filtered: boolean };

export function CourseMap({ chapters, edges, selected, onSelect, concepts, last, onOverview, filtered }: MapProps) {
  const t = useTranslations("teaching");
  const layout = useMemo(() => layoutCourseMap(chapters, edges), [chapters, edges]);
  const neighbors = new Set(layout.links.flatMap(({ edge }) => edge.from === selected ? [edge.to] : edge.to === selected ? [edge.from] : []));
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const anchor = useRef<{ left: number; top: number } | null>(null);
  const active = layout.items.get(selected);

  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const width = box.clientWidth;
    // Keep the first lesson in view on phones and fit shorter chapters on desktop.
    const compact = width < layout.firstColumn;
    const scale = compact ? 0.9 : Math.min(1, Math.max(0.8, width / layout.width));
    setZoom(scale);
    const center = layout.hubs[0].y * scale;
    box.scrollTo(compact ? (layout.firstColumn - nodeWidth) * scale - 16 : 0, Math.max(0, center - box.clientHeight / 2));
  }, [layout]);

  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box || !active || anchor.current) return;
    box.scrollTo((active.x + nodeWidth / 2) * zoom - box.clientWidth / 2, active.y * zoom - box.clientHeight / 2);
  }, [active, zoom]);

  const zoomTo = useCallback((scale: number, x?: number, y?: number) => {
    const box = viewport.current;
    if (!box) return;
    if (scale < 0.65) {
      onOverview();
      return;
    }
    const next = Math.min(2, scale);
    if (next === zoom) return;
    const px = x ?? box.clientWidth / 2;
    const py = y ?? box.clientHeight / 2;
    const anchored = (position: number, pixel: number, size: number, extent: number) => {
      const offset = (factor: number) => Math.max(0, (size - extent * factor) / 2);
      return (position + pixel - offset(zoom)) * next / zoom - pixel + offset(next);
    };
    anchor.current = {
      left: anchored(box.scrollLeft, px, box.clientWidth, layout.width),
      top: anchored(box.scrollTop, py, box.clientHeight, layout.height),
    };
    setZoom(next);
  }, [layout, zoom, onOverview]);

  useLayoutEffect(() => {
    if (anchor.current) viewport.current?.scrollTo(anchor.current);
    anchor.current = null;
  }, [zoom]);

  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    function wheel(event: WheelEvent) {
      if (!(event.ctrlKey || event.metaKey) || !box) return;
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      zoomTo(zoom * Math.exp(-event.deltaY * 0.004), event.clientX - rect.left, event.clientY - rect.top);
    }
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [zoom, zoomTo]);

  return <div className="flex min-w-0 flex-1 flex-col">
    <div className="relative min-h-0 flex-1">
      <div ref={viewport} role="region" aria-label={t("graphMap")}
        className="absolute inset-0 flex cursor-grab overflow-auto overscroll-contain bg-background/50 select-none active:cursor-grabbing [scrollbar-width:thin]"
        style={mapGrid}
        onPointerDown={(event) => {
          if (event.button !== 0 || event.pointerType === "touch" || (event.target instanceof Element && event.target.closest("button"))) return;
          const box = event.currentTarget;
          drag.current = { x: event.clientX, y: event.clientY, left: box.scrollLeft, top: box.scrollTop };
          box.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (start) event.currentTarget.scrollTo(start.left + start.x - event.clientX, start.top + start.y - event.clientY);
        }}
        onLostPointerCapture={() => { drag.current = null; }}>
        <div className="m-auto shrink-0 overflow-clip" style={{ width: layout.width * zoom, height: layout.height * zoom }}>
          <div className="relative origin-top-left" style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})` }}>
            <svg aria-hidden width={layout.width} height={layout.height} className="pointer-events-none absolute inset-0" fill="none">
              <defs>
                <marker id="course-map-arrow" markerWidth="8" markerHeight="10" refX="7" refY="5" orient="auto" markerUnits="userSpaceOnUse">
                  <path d="M0 0 L8 5 L0 10 Z" fill="context-stroke" />
                </marker>
              </defs>
              {layout.hubs.map((hub) => <g key={hub.chapter.title} stroke="var(--muted-foreground)" strokeWidth="1.5">
                {hub.branches.map((point) => <path key={point.node.id} d={branchPath(hub.x + chapterWidth, hub.y, point)}
                  opacity={point === active ? 0.9 : 0.4} />)}
              </g>)}
              {layout.links.map(({ edge, path, crossChapter }) => {
                const highlight = edge.from === selected || edge.to === selected;
                const prerequisite = edge.kind === "prerequisite" || edge.kind === "contains";
                return <path key={JSON.stringify(edge)} d={path} stroke={highlight || prerequisite ? "var(--primary)" : "var(--muted-foreground)"}
                  strokeWidth={highlight ? 2.5 : 1.6} opacity={highlight ? 1 : crossChapter ? 0.12 : selected ? 0.25 : 0.65}
                  strokeLinejoin="round" strokeDasharray={prerequisite ? undefined : "6 5"} markerEnd={prerequisite ? "url(#course-map-arrow)" : undefined} />;
              })}
            </svg>
            {layout.hubs.map(({ x, y, chapter }) => {
              const title = chapter.title || t("otherChapter");
              const prefix = /^(第\S+章|附录\S+)\s+/.exec(title)?.[0];
              const { secure, total } = chapterProgress(chapter.nodes, concepts);
              return <button key={chapter.title} type="button" onClick={onOverview} title={t("graphOverview")}
                className="absolute flex cursor-pointer flex-col overflow-hidden rounded-lg bg-primary px-3 pt-3 text-left text-primary-foreground shadow-sm focus-visible:outline-2 focus-visible:outline-ring"
                style={{ left: x, top: y - chapterHeight / 2, width: chapterWidth, height: chapterHeight }}>
                <span className="flex w-full items-center justify-between gap-1 text-xs opacity-95">
                  <span className="font-mono">{prefix}</span>
                  {!filtered && total > 0 && <span>{t("graphProgress", { secure, total })}</span>}
                </span>
                <span className="relative z-10 mt-1 line-clamp-2 font-display text-base leading-5 font-normal text-balance wrap-anywhere">{title.slice(prefix?.length)}</span>
                <ChapterWave />
              </button>;
            })}
            {chapters.flatMap((chapter) => chapter.nodes.map((node) => {
              const point = layout.items.get(node.id);
              if (!point) return null;
              const current = node.id === selected;
              const knowledge = node.kind === "knowledge";
              const status = knowledge ? nodeStatus(concepts, node) : undefined;
              const Icon = nodeIcons[node.kind];
              const number = knowledge && /^([\dA-Z]+\.\d+(?:\.\d+)?)\s+/.exec(node.title)?.[0];
              return <button key={node.id} type="button" title={node.title} aria-current={current ? "true" : undefined}
                onClick={() => onSelect(node.id)}
                style={{ left: point.x, top: point.y - nodeHeight / 2, width: nodeWidth, height: nodeHeight }}
                className={cn("absolute flex cursor-pointer flex-col gap-1 rounded-lg border border-input bg-card px-3.5 py-2.5 text-left shadow-sm hover:border-primary focus-visible:outline-2 focus-visible:outline-ring",
                  node.kind === "problem" && "border-dashed border-chart-2/60 bg-chart-2/5",
                  node.kind === "ability" && "border-l-4 border-l-chart-5 bg-card",
                  node.kind === "ethics" && "border-chart-3/30 bg-card",
                  status === "weak" && "border-warning/75 shadow-[inset_3px_0_0_var(--warning)]",
                  selected && !current && !neighbors.has(node.id) && "text-muted-foreground shadow-none",
                  neighbors.has(node.id) && "border-primary/70", current && "border-primary bg-accent ring-2 ring-primary/25")}>
                <span className={cn("flex w-full items-center gap-1.5 text-xs font-medium", nodeColors[node.kind])}>
                  <Icon className="size-4" strokeWidth={1.6} aria-hidden />
                  {number ? <span className="font-mono">{number}</span> : t(node.kind)}
                  <span className="grow" />
                  {last === node.id && <MapPin className="size-4" strokeWidth={1.6} aria-label={t("graphLast")} />}
                  <MasteryMark status={status} label={zoom > 1.1} />
                </span>
                <span className="line-clamp-2 text-sm leading-5 font-medium wrap-anywhere">{node.title.slice(number ? number.length : 0)}</span>
              </button>;
            }))}
          </div>
        </div>
      </div>
      <CourseMinimap viewport={viewport} layout={layout} zoom={zoom} selected={selected} />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-px w-5 bg-primary" />{t("prerequisite")}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="w-5 border-t border-dashed border-muted-foreground" />{t("related")}</span>
        {!!concepts.size && <div className="hidden md:block"><MasteryLegend /></div>}
      </div>
      <div className="ml-auto flex shrink-0 items-center">
        <Button variant="ghost" size="icon-sm" title={t("graphZoomOut")} aria-label={t("graphZoomOut")} onClick={() => zoomTo(zoom / 1.2)}><Minus aria-hidden /></Button>
        <Button variant="ghost" size="sm" className="w-16 font-mono" title={t("graphZoomReset")} aria-label={t("graphZoomReset")} onClick={() => zoomTo(1)}>{Math.round(zoom * 100)}%</Button>
        <Button variant="ghost" size="icon-sm" title={t("graphZoomIn")} aria-label={t("graphZoomIn")} onClick={() => zoomTo(zoom * 1.2)}><Plus aria-hidden /></Button>
        <Button variant="ghost" size="sm" onClick={onOverview}><ArrowLeft aria-hidden />{t("graphOverview")}</Button>
      </div>
    </div>
  </div>;
}
