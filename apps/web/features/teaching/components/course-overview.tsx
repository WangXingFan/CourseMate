import { ArrowUpRight, BookOpen, ChevronsRight, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type Chapter, chapterProgress } from "../model/course-map";
import { type GraphView, MasteryMark } from "./course-graph-nodes";

export const mapGrid = {
  backgroundImage: "radial-gradient(circle, color-mix(in oklab, var(--primary) 15%, transparent) 1px, transparent 1px)",
  backgroundSize: "22px 22px",
  backgroundAttachment: "local",
};

export function ChapterWave() {
  return <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 w-full" viewBox="0 0 184 40" fill="none" stroke="currentColor">
    {Array.from({ length: 6 }, (_, i) => (
      <path key={i} opacity={0.21 + i * 0.07} strokeWidth="1.25"
        d={`M-2 ${28 - i * 3} C35 ${-15 + i * 4} 59 ${60 - i * 2} 96 ${22 + i * 2} S154 ${20 - i * 6} 190 ${20 + i * 3}`} />
    ))}
  </svg>;
}

export function MasteryLegend() {
  return <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
    {["secure", "developing", "weak", "unassessed"].map((status) => <MasteryMark key={status} status={status} label />)}
  </div>;
}

type OverviewProps = Pick<GraphView, "chapters" | "concepts"> & {
  last: string;
  onOpen: (title: string) => void;
};

export function CourseOverview({ chapters, concepts, last, onOpen }: OverviewProps) {
  const t = useTranslations("teaching");
  const nodes = chapters.flatMap((group) => group.nodes);
  const progress = chapterProgress(nodes, concepts);
  const half = Math.ceil(chapters.length / 2);
  function branch(groups: Chapter[], right: boolean) {
    return <div className={cn("relative flex flex-col gap-4 lg:gap-0", right ? "lg:order-3 lg:pl-[22%]" : "lg:order-1 lg:pr-[22%]")}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden
        className={cn("absolute top-0 hidden h-full w-[22%] text-primary/45 lg:block", right ? "left-0" : "right-0 -scale-x-100")}>
        {groups.map((group, i) => {
          const y = (i + 0.5) * 100 / groups.length;
          return <path key={group.title} d={`M0 50 C65 50 35 ${y} 100 ${y}`} stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
      {groups.map((group) => {
        const title = group.title || t("otherChapter");
        const prefix = /^(第\S+章|附录\S+)\s+/.exec(title)?.[0];
        const { statuses, total, secure, weak } = chapterProgress(group.nodes, concepts);
        const recent = group.nodes.some((item) => item.id === last);
        return <div key={group.title} className="flex min-w-0 items-center lg:min-h-36 lg:flex-1 lg:py-2">
          <button type="button" onClick={() => onOpen(title)} aria-label={title} aria-describedby={`chapter-progress-${chapters.indexOf(group)}`} title={title}
            className={cn("group relative flex w-full cursor-pointer flex-col gap-2 rounded-lg border border-input bg-card px-4 py-3.5 text-left shadow-sm hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring",
              recent && "border-primary ring-2 ring-primary/15")}>
            <span className="flex w-full items-center gap-2 text-sm text-primary">
              <span className="font-mono">{prefix || <BookOpen className="size-4" strokeWidth={1.6} aria-hidden />}</span>
              {recent && <span className="inline-flex items-center gap-1 text-xs"><MapPin className="size-4" strokeWidth={1.6} aria-hidden />{t("graphLast")}</span>}
              <ArrowUpRight className="ml-auto size-4 shrink-0 text-muted-foreground group-hover:text-primary" strokeWidth={1.6} aria-hidden />
            </span>
            <span className="line-clamp-2 font-display text-lg leading-6 font-normal wrap-anywhere xl:text-xl">{title.slice(prefix?.length)}</span>
            {total > 0 && <span aria-hidden className="mt-1 flex w-full gap-1">
              {statuses.map((status, index) => <span key={index} className={cn("h-1.5 min-w-0 flex-1 rounded-sm bg-border",
                status === "secure" && "bg-success", status === "developing" && "bg-primary", status === "weak" && "bg-warning")} />)}
            </span>}
            <span id={`chapter-progress-${chapters.indexOf(group)}`} className="flex w-full flex-wrap justify-between gap-x-2 text-xs text-muted-foreground">
              {total ? t("graphProgress", { secure, total }) : t("graphCount", { count: group.nodes.length })}
              {weak > 0 && <span className="text-warning">{t("graphWeak", { count: weak })}</span>}
            </span>
          </button>
        </div>;
      })}
    </div>;
  }
  return <div className="flex min-w-0 flex-1 flex-col">
    <nav aria-label={t("graphOverview")} className="min-h-0 flex-1 overflow-auto bg-background/50 p-4 lg:px-6 xl:px-10" style={mapGrid}>
      <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_11rem_minmax(0,1fr)] lg:content-center lg:gap-0 xl:grid-cols-[minmax(0,1fr)_13rem_minmax(0,1fr)]">
        <div className="relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-lg bg-primary px-3 py-5 text-primary-foreground shadow-sm lg:order-2 lg:min-h-40 lg:self-center lg:pb-12">
          <h2 className="z-10 text-center font-display text-2xl leading-tight font-normal">{t("graphCourse")}</h2>
          <span className="z-10 text-sm">{progress.total ? t("graphProgress", { secure: progress.secure, total: progress.total }) : t("graphCount", { count: nodes.length })}</span>
          <div className="hidden lg:block"><ChapterWave /></div>
        </div>
        {branch(chapters.slice(0, half), false)}
        {branch(chapters.slice(half), true)}
      </div>
    </nav>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2">
      {progress.total > 0 && <MasteryLegend />}
      <Button className="ml-auto" size="sm" variant="ghost" onClick={() => onOpen("")}><ChevronsRight aria-hidden />{t("graphExpand")}</Button>
    </div>
  </div>;
}
