import { Maximize2, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { GraphEdge } from "@/shared/api/teaching";
import { layoutCourseNetwork, networkConnections } from "../model/course-network";
import type { GraphView } from "./course-graph-nodes";
import { CourseNetworkDrawing } from "./course-network-drawing";
import { mapGrid, MasteryLegend } from "./course-overview";

type Props = GraphView & { edges: GraphEdge[]; search: string; weakOnly: boolean; onReset: () => void };

export function CourseNetworkMap({ chapters, concepts, selected, onSelect, edges, search, weakOnly, onReset }: Props) {
  const t = useTranslations("teaching");
  const m = useTranslations("learning.mastery");
  const allNodes = useMemo(() => chapters.flatMap((chapter) => chapter.nodes.filter((node) => node.kind === "knowledge")), [chapters]);
  const points = allNodes.filter((node) => node.id.startsWith("point:"));
  const resources = new Set(allNodes.flatMap((node) => node.resources.map((resource) => resource.url)));
  const secure = points.filter((node) => concepts.get(node.id)?.status === "secure").length;
  const weak = points.filter((node) => concepts.get(node.id)?.status === "weak").length;
  const layout = useMemo(() => {
    if (!weakOnly) return layoutCourseNetwork(chapters);
    const weakPoints = new Set(allNodes.filter((node) => concepts.get(node.id)?.status === "weak").map((node) => node.id));
    const parents = new Set(allNodes.filter((node) => weakPoints.has(node.id)).map((node) => node.lessonId));
    return layoutCourseNetwork(chapters.map((chapter) => ({ ...chapter, nodes: chapter.nodes.filter((node) => weakPoints.has(node.id) || parents.has(node.id)) })));
  }, [chapters, concepts, allNodes, weakOnly]);
  const viewport = useRef<HTMLDivElement>(null);
  const fitted = useRef(true);
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [camera, setCamera] = useState({ x: 0, y: 0, scale: 0.2 });
  const fit = useCallback(() => {
    const box = viewport.current;
    if (!box) return;
    fitted.current = true;
    setCamera({ x: box.clientWidth / 2, y: box.clientHeight / 2, scale: Math.max(0.025, Math.min(box.clientWidth - 64, box.clientHeight - 64) / (layout.extent * 2)) });
  }, [layout]);
  useLayoutEffect(() => { fit(); }, [fit]);
  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    let width = box.clientWidth, height = box.clientHeight;
    const observer = new ResizeObserver(() => {
      if (fitted.current) fit();
      else setCamera((value) => ({ ...value, x: value.x + (box.clientWidth - width) / 2, y: value.y + (box.clientHeight - height) / 2 }));
      width = box.clientWidth; height = box.clientHeight;
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit]);
  const zoom = useCallback((factor: number, x?: number, y?: number) => {
    const box = viewport.current;
    if (!box) return;
    fitted.current = false;
    setCamera((value) => {
      const scale = Math.min(2.5, Math.max(0.025, value.scale * factor));
      const px = x ?? box.clientWidth / 2, py = y ?? box.clientHeight / 2;
      return { scale, x: px - (px - value.x) * scale / value.scale, y: py - (py - value.y) * scale / value.scale };
    });
  }, []);
  useEffect(() => {
    const box = viewport.current;
    if (!box) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      zoom(Math.exp(-event.deltaY * 0.003), event.clientX - rect.left, event.clientY - rect.top);
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [zoom]);
  useLayoutEffect(() => {
    const point = layout.nodes.get(selected), box = viewport.current;
    if (!point || !box) return;
    const ids = new Set([selected, ...networkConnections(layout, edges, selected).flatMap((edge) => [edge.from, edge.to])]);
    const neighbors = [...layout.nodes.values()].filter((node) => ids.has(node.id));
    const left = Math.min(...neighbors.map((node) => node.x)), right = Math.max(...neighbors.map((node) => node.x));
    const top = Math.min(...neighbors.map((node) => node.y)), bottom = Math.max(...neighbors.map((node) => node.y));
    const scale = Math.max(0.025, Math.min(0.85, (box.clientWidth - 150) / Math.max(200, right - left), (box.clientHeight - 130) / Math.max(200, bottom - top)));
    fitted.current = false;
    setCamera({ scale, x: box.clientWidth / 2 - (left + right) / 2 * scale, y: box.clientHeight / 2 - (top + bottom) / 2 * scale });
  }, [selected, layout, edges]);
  const focusChapter = (id: string) => {
    const branch = layout.nodes.get(id), box = viewport.current;
    if (!branch || !box) return;
    const members = [...layout.nodes.values()].filter((node) => node.id === id || node.parent === id || layout.nodes.get(node.parent)?.parent === id);
    const left = Math.min(...members.map((node) => node.x)), right = Math.max(...members.map((node) => node.x));
    const top = Math.min(...members.map((node) => node.y)), bottom = Math.max(...members.map((node) => node.y));
    const scale = Math.min(1.2, (box.clientWidth - 160) / Math.max(200, right - left), (box.clientHeight - 140) / Math.max(200, bottom - top));
    fitted.current = false;
    onSelect("");
    setCamera({ scale: Math.max(0.025, scale), x: box.clientWidth / 2 - (left + right) / 2 * scale, y: box.clientHeight / 2 - (top + bottom) / 2 * scale });
  };
  const query = search.trim().toLocaleLowerCase();
  const matches = [...layout.nodes.values()].filter(({ node }) => node && `${node.id} ${node.title} ${node.description}`.toLocaleLowerCase().includes(query));
  return <section className="flex min-w-0 flex-1 flex-col" aria-label={t("graphNetwork")}>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-border px-4 py-3 md:grid-cols-4 md:px-5">
      {[
        { label: t("graphKnowledgeCount"), value: points.length },
        { label: t("graphResourceCount"), value: resources.size },
        { label: m("status.secure"), value: concepts.size ? secure : "—" },
        { label: m("status.weak"), value: concepts.size ? weak : "—" },
      ].map(({ label, value }) => <div key={label} className="border-l-2 border-primary pl-3">
        <dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-mono text-xl">{value}</dd>
      </div>)}
    </dl>
    {query && <p role="status" className="border-b border-border px-4 py-2 text-sm">{t("graphNetworkMatches", { count: matches.length })}</p>}
    <div ref={viewport} className="relative min-h-80 flex-1 overflow-hidden bg-background" style={mapGrid}>
      {!layout.nodes.size ? <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
        <p role="status" className="text-sm">{t("graphEmpty")}</p><Button variant="outline" onClick={onReset}>{t("graphReset")}</Button>
      </div> : <svg className="absolute inset-0 size-full touch-none select-none cursor-grab active:cursor-grabbing" aria-label={t("graphCanvas")} data-course-network
        onDoubleClick={(event) => { if (!(event.target instanceof Element && event.target.closest("[data-network-node]"))) onSelect(""); }}
        onKeyDown={(event) => { if (event.key === "Escape") onSelect(""); }}
        onPointerDown={(event) => {
          if (event.button !== 0 || (event.target instanceof Element && event.target.closest("[data-network-node]"))) return;
          fitted.current = false;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: camera.x, top: camera.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (start?.id === event.pointerId) setCamera((value) => ({ ...value, x: start.left + event.clientX - start.x, y: start.top + event.clientY - start.y }));
        }} onLostPointerCapture={() => { drag.current = null; }}>
        <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`} data-network-camera>
          <CourseNetworkDrawing layout={layout} concepts={concepts} edges={edges} selected={selected} search={search} scale={camera.scale}
            onSelect={onSelect} onChapter={focusChapter} onFit={() => { onSelect(""); fit(); }} />
        </g>
      </svg>}
      <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-lg border border-border bg-card p-1 shadow-sm">
        <Button type="button" size="icon-sm" variant="ghost" aria-label={t("graphZoomOut")} onClick={() => zoom(1 / 1.3)}><Minus aria-hidden /></Button>
        <span className="w-12 text-center font-mono text-xs" aria-live="off">{Math.round(camera.scale * 100)}%</span>
        <Button type="button" size="icon-sm" variant="ghost" aria-label={t("graphZoomIn")} onClick={() => zoom(1.3)}><Plus aria-hidden /></Button>
        <Button type="button" size="icon-sm" variant="ghost" aria-label={t("graphFit")} onClick={() => { onSelect(""); fit(); }}><Maximize2 aria-hidden /></Button>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
      <MasteryLegend />
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2"><span aria-hidden className="w-5 border-t border-primary" />{t("prerequisite")}</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="w-5 border-t border-dashed border-primary" />{t("related")}</span>
      </div>
    </div>
  </section>;
}
