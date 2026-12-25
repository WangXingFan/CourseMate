import { ArrowRight, ArrowUpRight, BookOpen, CircleCheck, CircleDashed, CircleDot, CircleHelp, CircleAlert, Compass, Flag, MapPin, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MasteryConcept } from "@/shared/api/learning-mastery";
import type { CourseGraph, GraphNode } from "@/shared/api/teaching";
import { type Chapter, graphNeighbors, nodeStatus, suggestedLesson } from "../model/course-map";

export type GraphView = {
  chapters: Chapter[];
  selected: string;
  last: string;
  onSelect: (id: string) => void;
  concepts: Map<string, MasteryConcept>;
};

export const nodeIcons: Record<string, typeof BookOpen> = { knowledge: BookOpen, problem: CircleHelp, ability: Compass, ethics: Flag };
export const nodeColors: Record<string, string> = { knowledge: "text-primary", problem: "text-chart-2", ability: "text-chart-5", ethics: "text-chart-3" };
const statuses = {
  secure: { icon: CircleCheck, color: "text-success" },
  developing: { icon: CircleDot, color: "text-primary" },
  weak: { icon: CircleAlert, color: "text-warning" },
  unassessed: { icon: CircleDashed, color: "text-muted-foreground" },
};

export function MasteryMark({ status, label = false }: { status?: string; label?: boolean }) {
  const m = useTranslations("learning.mastery");
  if (!status) return null;
  const key = status === "secure" || status === "developing" || status === "weak" ? status : "unassessed";
  const { icon: Icon, color } = statuses[key];
  return <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground" title={m(`status.${key}`)}>
    <Icon className={cn("size-4", color)} strokeWidth={1.6} aria-hidden />
    <span className={label ? "" : "sr-only"}>{m(`status.${key}`)}</span>
  </span>;
}

export function CourseGraphList({ chapters, selected, onSelect, concepts, last }: GraphView) {
  const t = useTranslations("teaching");
  const list = useRef<HTMLElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const box = list.current;
    const row = current.current;
    if (selected && box && row) box.scrollTop = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2;
  }, [selected]);
  return <nav ref={list} className="relative min-w-0 flex-1 overflow-y-auto" aria-label={t("graphList")}>
    {chapters.map((group) => <section key={group.title}>
      <h2 className="border-b border-border bg-secondary/60 px-5 py-4 font-display text-lg font-normal">{group.title || t("otherChapter")}</h2>
      {group.nodes.map((item) => {
        const Icon = nodeIcons[item.kind];
        return <button type="button" key={item.id} ref={item.id === selected ? current : undefined}
          aria-current={item.id === selected ? "true" : undefined} onClick={() => onSelect(item.id)}
          className={cn("flex w-full cursor-pointer items-center gap-3 border-b border-border px-5 py-4 text-left hover:bg-accent aria-current:bg-accent aria-current:shadow-[inset_2px_0_0_var(--primary)]", item.id.startsWith("point:") && "bg-muted/30 py-2 pl-12")}>
          <Icon className={cn("size-4 shrink-0", nodeColors[item.kind])} strokeWidth={1.6} aria-hidden />
          <span className="sr-only">{t(item.kind)}</span>
          <span className="min-w-0 flex-1 text-sm leading-6 wrap-anywhere">{item.title}</span>
          {last === item.id && <MapPin className="size-4 shrink-0 text-primary" strokeWidth={1.6} aria-label={t("graphLast")} />}
          {item.kind === "knowledge" && <MasteryMark status={nodeStatus(concepts, item)} />}
          <ArrowRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} aria-hidden />
        </button>;
      })}
    </section>)}
  </nav>;
}

type DetailsProps = Pick<GraphView, "concepts" | "onSelect"> & {
  graph: CourseGraph;
  node: GraphNode;
  onEdit?: () => void;
  children: ReactNode;
};

export function CourseGraphDetails({ graph, node, onSelect, onEdit, concepts, children }: DetailsProps) {
  const t = useTranslations("teaching");
  const m = useTranslations("learning.mastery");
  const neighbors = graphNeighbors(graph, node.id);
  const g = useTranslations("learning.goals");
  const points = neighbors.nextLesson.filter((item) => item.id.startsWith("point:"));
  neighbors.nextLesson = neighbors.nextLesson.filter((item) => !item.id.startsWith("point:"));
  const status = node.kind === "knowledge" ? nodeStatus(concepts, node) : undefined;
  const suggested = status === "secure" ? suggestedLesson(graph, neighbors.nextLesson, concepts) : undefined;
  const Icon = nodeIcons[node.kind];
  const links = new Map(node.resources.map((item) => [item.url, item.title]));
  const weak = concepts.get(node.id)?.status === "weak" ? concepts.get(node.id) : undefined;
  if (weak) links.set(weak.practiceHref, m("practice"));
  return <div className="space-y-6 wrap-anywhere">
    <div className="space-y-3">
      <div className={cn("flex items-center gap-2 pr-9 text-sm", nodeColors[node.kind])}><Icon className="size-4" strokeWidth={1.6} aria-hidden />{t(node.kind)}</div>
      <h2 className="font-display text-2xl leading-snug font-normal">{node.title}</h2>
      <MasteryMark status={status} label />
      {!!points.length && <ul className="divide-y divide-border">
        {points.map((point) => <li key={point.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
          <button type="button" className="w-full text-left hover:text-primary" onClick={() => onSelect(point.id)}>{point.title}</button>
          <span className="text-xs text-muted-foreground">{m(`kind.${concepts.get(point.id)?.kind ?? (point.id.includes(".x.") ? "extension" : "core")}`)}</span>
          <MasteryMark status={concepts.get(point.id)?.status} label />
        </li>)}
      </ul>}
      {node.description && <p className="text-base leading-8 whitespace-pre-wrap">{node.description}</p>}
      {onEdit && <Button variant="outline" size="sm" onClick={onEdit}><Pencil aria-hidden />{t("edit")}</Button>}
    </div>
    {!!links.size && <section className="border-t border-border pt-4">
      <h3 className="mb-2 font-display text-lg font-normal">{t("resources")}</h3>
      {Array.from(links, ([url, title]) => {
        const priority = url === weak?.practiceHref;
        return <a key={url} href={url} className={cn("flex min-h-10 items-center justify-between gap-3 py-2 text-sm text-primary hover:underline",
          priority && "rounded-md bg-accent px-3 font-medium")}>
          {priority ? t("graphPractice") : title}<ArrowUpRight className="size-4 shrink-0" strokeWidth={1.6} aria-hidden />
        </a>;
      })}
      {status && <a className="flex min-h-10 items-center justify-between gap-3 text-sm text-primary hover:underline" href="/learn/mastery">
        {m("title")}<ArrowUpRight className="size-4 shrink-0" strokeWidth={1.6} aria-hidden />
      </a>}
    </section>}
    {suggested && <button type="button" onClick={() => onSelect(suggested.id)}
      className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md bg-accent p-3 text-left text-sm hover:text-primary">
      <span><span className="mb-1 block text-xs font-medium text-primary">{t("graphRecommended")}</span>{suggested.title}</span>
      <ArrowRight className="size-4 shrink-0" strokeWidth={1.6} aria-hidden />
    </button>}
    {(["prerequisite", "nextLesson", "related"] as const).map((kind) => neighbors[kind].some((other) => other !== suggested) && (
      <section key={kind} className="border-t border-border pt-4">
        <h3 className="mb-2 font-display text-lg font-normal">{node.id.startsWith("point:") && kind === "prerequisite" ? g("parent") : t(kind)}</h3>
        {neighbors[kind].map((other) => other !== suggested && <button type="button" key={other.id} onClick={() => onSelect(other.id)}
          className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 py-2 text-left text-sm hover:text-primary">
          <span className="min-w-0 flex-1">{other.title}</span>
          {other.kind === "knowledge" && <MasteryMark status={nodeStatus(concepts, other)} />}
          <ArrowRight className="size-4 shrink-0" strokeWidth={1.6} aria-hidden />
        </button>)}
      </section>
    ))}
    {children}
  </div>;
}
