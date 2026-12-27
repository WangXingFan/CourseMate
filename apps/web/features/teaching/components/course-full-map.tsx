import { Download, Maximize2, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { GraphEdge } from "@/shared/api/teaching";
import { useTeachingMapExport } from "../hooks/use-teaching-map-export";
import { layoutFullCourse } from "../model/course-full-map";
import { CourseFullMapDrawing } from "./course-full-map-drawing";
import type { GraphView } from "./course-graph-nodes";
import { mapGrid, MasteryLegend } from "./course-overview";

type Props = GraphView & { edges: GraphEdge[]; search: string };

export function CourseFullMap({ chapters, concepts, selected, onSelect, edges, search }: Props) {
  const t = useTranslations("teaching");
  const layout = useMemo(() => layoutFullCourse(chapters), [chapters]);
  const viewport = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const anchor = useRef<{ left: number; top: number } | null>(null);
  const located = useRef<{ id: string; layout: typeof layout } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [fitted, setFitted] = useState(true);
  const exporting = useTeachingMapExport();
  const query = search.trim().toLocaleLowerCase();
  const matches = [...layout.items.values()].filter(({ node }) => `${node.id} ${node.title} ${node.description}`.toLocaleLowerCase().includes(query));

  const fit = useCallback(() => {
    const box = viewport.current;
    if (!box) return;
    const scale = Math.min(1, (box.clientWidth - 24) / layout.width, (box.clientHeight - 24) / layout.height);
    setZoom(Math.max(0.04, scale));
    setFitted(true);
    box.scrollTo(0, 0);
  }, [layout]);

  useLayoutEffect(() => { fit(); }, [fit]);
  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const observer = new ResizeObserver(() => { if (fitted) fit(); });
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit, fitted]);

  const zoomTo = useCallback((scale: number, x?: number, y?: number) => {
    const box = viewport.current;
    if (!box) return;
    const next = Math.min(2.5, Math.max(0.04, scale));
    const px = x ?? box.clientWidth / 2, py = y ?? box.clientHeight / 2;
    const offset = (size: number, extent: number, factor: number) => Math.max(0, (size - extent * factor) / 2);
    anchor.current = {
      left: (box.scrollLeft + px - offset(box.clientWidth, layout.width, zoom)) * next / zoom - px + offset(box.clientWidth, layout.width, next),
      top: (box.scrollTop + py - offset(box.clientHeight, layout.height, zoom)) * next / zoom - py + offset(box.clientHeight, layout.height, next),
    };
    setFitted(false);
    setZoom(next);
  }, [layout, zoom]);
  useLayoutEffect(() => {
    if (anchor.current) viewport.current?.scrollTo(anchor.current);
    anchor.current = null;
  }, [zoom]);
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      zoomTo(zoom * Math.exp(-event.deltaY * 0.004), event.clientX - rect.left, event.clientY - rect.top);
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [zoom, zoomTo]);

  // Search and detail links locate the selected point at a readable scale.
  useLayoutEffect(() => {
    if (located.current?.id === selected && located.current.layout === layout) return;
    located.current = { id: selected, layout };
    if (!selected) return;
    const point = layout.items.get(selected) ?? layout.sections.get(selected);
    const box = viewport.current;
    if (!point || !box) return;
    const scale = Math.max(zoom, 0.9);
    setFitted(false);
    const position = { left: (point.x + 130) * scale - box.clientWidth / 2, top: (point.y + 24) * scale - box.clientHeight / 2 };
    if (scale !== zoom) { anchor.current = position; setZoom(scale); }
    else box.scrollTo(position);
  }, [selected, layout, zoom]);

  return <section className="flex min-w-0 flex-1 flex-col" aria-label={t("graphFull")}>
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
      <span className="mr-auto text-sm">{query ? t("graphMatches", { count: matches.length, total: layout.items.size }) : t("graphPointCount", { count: layout.items.size })}</span>
      <Button type="button" size="sm" variant="outline" disabled={exporting.busy} onClick={() => { if (drawing.current) void exporting.save(drawing.current, "svg"); }}><Download className="size-4" strokeWidth={1.6} aria-hidden />SVG</Button>
      <Button type="button" size="sm" variant="outline" disabled={exporting.busy} onClick={() => { if (drawing.current) void exporting.save(drawing.current, "png"); }}><Download className="size-4" strokeWidth={1.6} aria-hidden />PNG</Button>
    </div>
    {exporting.error && <p role="alert" className="border-b px-3 py-2 text-sm text-destructive">{exporting.error}</p>}
    <div ref={viewport} role="region" aria-label={t("graphCanvas")}
      className="relative flex min-h-0 flex-1 cursor-grab overflow-auto overscroll-contain select-none active:cursor-grabbing" style={mapGrid}
      onPointerDown={(event) => {
        if (event.button !== 0 || event.pointerType === "touch" || (event.target instanceof Element && event.target.closest('[role="button"]'))) return;
        const box = event.currentTarget;
        drag.current = { x: event.clientX, y: event.clientY, left: box.scrollLeft, top: box.scrollTop };
        box.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start) event.currentTarget.scrollTo(start.left + start.x - event.clientX, start.top + start.y - event.clientY);
      }}
      onLostPointerCapture={() => { drag.current = null; }}>
      <div className="m-auto shrink-0" style={{ width: layout.width * zoom, height: layout.height * zoom }}>
        <svg ref={drawing} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width * zoom} height={layout.height * zoom} style={{ fontFamily: "var(--font-sans)" }}
          aria-label={t("graphFull")} data-full-course-map>
          <CourseFullMapDrawing layout={layout} concepts={concepts} selected={selected} search={search} edges={edges} onSelect={onSelect} />
        </svg>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
      {!!concepts.size && <div className="hidden md:block"><MasteryLegend /></div>}
      <div className="ml-auto flex flex-wrap items-center gap-1">
        <Button type="button" size="icon-sm" variant="ghost" aria-label={t("graphZoomOut")} onClick={() => zoomTo(zoom / 1.25)}><Minus className="size-4" aria-hidden /></Button>
        <Button type="button" size="sm" variant="ghost" className="w-16 font-mono" aria-label={t("graphZoomReset")} onClick={() => zoomTo(1)}>{Math.round(zoom * 100)}%</Button>
        <Button type="button" size="icon-sm" variant="ghost" aria-label={t("graphZoomIn")} onClick={() => zoomTo(zoom * 1.25)}><Plus className="size-4" aria-hidden /></Button>
        <Button type="button" size="sm" variant="outline" onClick={fit}><Maximize2 className="size-4" strokeWidth={1.6} aria-hidden />{t("graphFit")}</Button>
      </div>
    </div>
  </section>;
}
