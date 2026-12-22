import { Map as MapIcon, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { chapterHeight, chapterWidth, type layoutCourseMap, nodeHeight, nodeWidth } from "../model/course-map";

type MinimapProps = {
  viewport: RefObject<HTMLDivElement | null>;
  layout: ReturnType<typeof layoutCourseMap>;
  zoom: number;
  selected: string;
};

export function CourseMinimap({ viewport, layout, zoom, selected }: MinimapProps) {
  const t = useTranslations("teaching");
  const frame = useRef<SVGRectElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [open, setOpen] = useState(true);
  useLayoutEffect(() => {
    const box = viewport.current;
    if (!box) return;
    function sync() {
      if (!box) return;
      const { width, height } = layout;
      setOverflow(width * zoom > box.clientWidth || height * zoom > box.clientHeight);
      const rect = frame.current;
      if (!rect) return;
      rect.setAttribute("x", String(box.scrollLeft / zoom));
      rect.setAttribute("y", String(box.scrollTop / zoom));
      rect.setAttribute("width", String(Math.min(width, box.clientWidth / zoom)));
      rect.setAttribute("height", String(Math.min(height, box.clientHeight / zoom)));
    }
    const observer = new ResizeObserver(sync);
    observer.observe(box);
    box.addEventListener("scroll", sync);
    sync();
    return () => { observer.disconnect(); box.removeEventListener("scroll", sync); };
  }, [viewport, layout, zoom]);

  return <div className="absolute right-3 bottom-3 hidden md:not-[hidden]:flex md:flex-col md:items-end" hidden={!overflow}>
    <Button variant="outline" size="icon-sm" className="mb-1 bg-card" aria-expanded={open}
      aria-label={t("graphMinimap")} title={t("graphMinimap")} onClick={() => setOpen(!open)}>
      {open ? <X aria-hidden /> : <MapIcon aria-hidden />}
    </Button>
    <button type="button" aria-label={t("graphJump")} title={t("graphJump")} hidden={!open}
      className="cursor-crosshair rounded-md border border-input bg-card p-1.5 shadow-sm"
      onClick={(event) => {
        const box = viewport.current;
        if (!box) return;
        const rect = event.currentTarget.querySelector("svg")?.getBoundingClientRect();
        if (!rect) return;
        const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
        const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
        box.scrollTo(layout.width * zoom * x - box.clientWidth / 2, layout.height * zoom * y - box.clientHeight / 2);
      }}>
        <svg aria-hidden viewBox={`0 0 ${layout.width} ${layout.height}`} preserveAspectRatio="none" className="h-24 w-32">
          {layout.hubs.map((hub) => <rect key={hub.chapter.title} x={hub.x} y={hub.y - chapterHeight / 2} width={chapterWidth} height={chapterHeight} fill="var(--primary)" />)}
          {Array.from(layout.items, ([id, point]) => <rect key={id} x={point.x} y={point.y - nodeHeight / 2} width={nodeWidth} height={nodeHeight}
            fill={id === selected ? "var(--primary)" : "var(--muted-foreground)"} opacity={id === selected ? 1 : 0.45} />)}
          <rect ref={frame} stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.12} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
    </button>
  </div>;
}
