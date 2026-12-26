"use client";

import type { PointComparison, PointScoreReport } from "@deeix/api-contract";
import { ChartBar, ChartLine, ChartNoAxesCombined, ChartPie, ChartScatter, ChevronDown, ChevronLeft, ChevronRight, Cloud, Download, Grid3x3, Radar, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { type PointScoreScope, useLearningPointScores } from "../hooks/use-learning-point-export";
import { savePointChart } from "../model/point-chart-png";
import { type ChartKind, chartKinds, type ScoreMetric } from "../model/point-charts";
import { ScoreFigure } from "./point-score-figure";
import { useMasteryPeriodLabel } from "./shared/mastery-period-filter";

const icons = { bar: ChartBar, pie: ChartPie, radar: Radar, line: ChartLine, scatter: ChartScatter, heat: Grid3x3, cloud: Cloud };

export function PointScoreCharts({ disabled, ...scope }: PointScoreScope & { disabled?: boolean }) {
  const t = useTranslations("learning.charts");
  return <Dialog>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" disabled={disabled}>
        <ChartNoAxesCombined className="size-4" strokeWidth={1.6} aria-hidden />{t("open")}
      </Button>
    </DialogTrigger>
    <DialogContent aria-describedby={undefined} className="flex max-h-[94svh] max-w-[calc(100%-1rem)] flex-col gap-0 bg-background p-0 sm:max-w-[980px]">
      <ChartReader {...scope} />
    </DialogContent>
  </Dialog>;
}

function ChartReader(scope: PointScoreScope) {
  const { data, error, retry } = useLearningPointScores(scope);
  const t = useTranslations("learning.charts");
  const m = useTranslations("learning.mastery");
  return <>
    <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-6">
      <DialogTitle className="font-display text-xl font-normal">{t("open")}</DialogTitle>
      <DialogClose asChild><Button variant="ghost" size="icon" aria-label={t("close")}><X className="size-5" strokeWidth={1.5} aria-hidden /></Button></DialogClose>
    </div>
    {error ? <div className="flex items-center gap-4 p-6"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={retry}>{m("retry")}</Button></div>
      : !data ? <div role="status" className="flex items-center gap-2 p-6 text-sm"><Spinner />{m("loading")}</div>
      : data.points.some((point) => point.graded) ? <Charts data={data} scope={scope} />
      : <p role="status" className="p-6 text-sm">{t("empty")}</p>}
  </>;
}

function PointPicker({ points, selected, change }: { points: PointComparison[]; selected: PointComparison[]; change: (points: PointComparison[]) => void }) {
  const t = useTranslations("learning.charts");
  const [query, setQuery] = useState("");
  const filtered = points.filter((p) => p.title.includes(query.trim()));
  return <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline">{t("selected", { count: selected.length })}<ChevronDown className="size-4" strokeWidth={1.5} aria-hidden /></Button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-[min(24rem,calc(100vw-2rem))] space-y-2 p-3 text-sm">
      <Input aria-label={t("search")} placeholder={t("search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="flex flex-wrap">
        <Button size="sm" variant="ghost" onClick={() => change(filtered.filter((p) => p.graded))}>{t("gradedOnly")}</Button>
        <Button size="sm" variant="ghost" onClick={() => change(filtered)}>{t("selectAll")}</Button>
        <Button size="sm" variant="ghost" onClick={() => change([])}>{t("clear")}</Button>
      </div>
      <div className="max-h-[min(38svh,320px)] overflow-y-auto">
        {filtered.map((point) => <label key={point.number} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
          <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={selected.includes(point)}
            onChange={(e) => change(points.filter((p) => p === point ? e.target.checked : selected.includes(p)))} />
          <span className="flex-1">{point.title}</span><span className="font-mono text-muted-foreground">{point.graded}</span>
        </label>)}
        {!filtered.length && <p className="p-2">{t("noMatch")}</p>}
      </div>
    </PopoverContent>
  </Popover>;
}

function Pager({ page, pages, label, change }: { page: number; pages: number; label: string; change: (page: number) => void }) {
  const t = useTranslations("learning.charts");
  if (pages <= 1) return null;
  return <div className="flex items-center gap-1 text-sm" role="group" aria-label={label}>
    <Button size="icon" variant="ghost" aria-label={t("previous", { label })} disabled={!page} onClick={() => change(page - 1)}><ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden /></Button>
    <span className="tabular-nums">{label} {page + 1}/{pages}</span>
    <Button size="icon" variant="ghost" aria-label={t("next", { label })} disabled={page + 1 >= pages} onClick={() => change(page + 1)}><ChevronRight className="size-4" strokeWidth={1.5} aria-hidden /></Button>
  </div>;
}

function Charts({ data, scope }: { data: PointScoreReport; scope: PointScoreScope }) {
  const t = useTranslations("learning.charts");
  const a = useTranslations("learning.attainment");
  const compact = useIsMobile();
  const period = useMasteryPeriodLabel(scope.period);
  const [kind, setKind] = useState<ChartKind>("bar");
  const [metric, setMetric] = useState<ScoreMetric>("average");
  const [selected, setSelected] = useState(() => data.points.filter((p) => p.graded));
  const [focus, setFocus] = useState(selected[0]);
  const [page, setPage] = useState(0);
  const [rosterPage, setRosterPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const figure = useRef<SVGSVGElement>(null);
  const single = kind === "pie" || kind === "scatter";
  const size = kind === "bar" ? 12 : kind === "cloud" ? data.points.length : kind === "line" ? 3 : 5;
  const pages = single ? 1 : Math.ceil(selected.length / size);
  const rosterPages = kind === "heat" ? Math.ceil(data.students.length / 36) : 1;
  const points = single ? [focus] : selected.slice(page * size, (page + 1) * size);
  const students = kind === "heat" ? data.students.slice(rosterPage * 36, (rosterPage + 1) * 36) : data.students;
  const who = scope.studentID ? data.students[0].username : a("all");
  const roster = rosterPages > 1
    ? t("rosterPage", { start: rosterPage * 36 + 1, end: rosterPage * 36 + students.length, total: data.students.length })
    : t("roster", { count: data.students.length });
  const caption = [scope.classroom.name, who, roster].join(" · ");
  const chart = { kind, points, students, metric, caption, period };
  const empty = !points.length || !points.some((p) => p.graded) || (kind === "cloud" && !points.some((p) => p.lost));

  async function save() {
    if (!figure.current) return;
    setFailed(false);
    setSaving(true);
    try {
      const range = points.length === 1 ? points[0].number : [points[0].number, points.at(-1)?.number].join("-");
      const name = [scope.classroom.name, who, kind === "bar" ? t(metric) : t(kind), range, rosterPages > 1 ? rosterPage + 1 : ""].filter(Boolean).join("_");
      await savePointChart(figure.current, `${name}.png`);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <div className="grid grid-cols-4 gap-1 border-b border-border px-3 py-2 sm:flex sm:flex-wrap sm:px-5" role="group" aria-label={t("type")}>
      {chartKinds.map((key) => {
        const Icon = icons[key];
        return <Button key={key} variant="ghost" type="button" aria-pressed={key === kind}
          className={cn("px-1 sm:px-3", key === kind && "bg-accent text-primary shadow-[inset_2px_0_0_var(--primary)]")}
          onClick={() => { setKind(key); setPage(0); setRosterPage(0); setFailed(false); }}>
          <Icon className="hidden size-4 sm:block" strokeWidth={1.6} aria-hidden />{t(key)}
        </Button>;
      })}
    </div>
    <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
      {single ? <select className="h-9 min-w-0 max-w-full rounded-md border border-input bg-card px-2 text-sm" aria-label={a("point")} value={focus.number}
        onChange={(e) => setFocus(data.points[e.target.selectedIndex])}>
        {data.points.map((p) => <option key={p.number} value={p.number}>{p.title} · {t("graded", { count: p.graded })}</option>)}
      </select> : <>
        <PointPicker points={data.points} selected={selected} change={(next) => { setPage(0); setSelected(next); if (next.length) setFocus(next[0]); }} />
        {kind === "bar" && <select className="h-9 rounded-md border border-input bg-card px-2 text-sm" aria-label={t("metric")} value={metric}
          onChange={(e) => setMetric(e.target.value === "average" ? "average" : "aggregate")}>
          <option value="average">{t("average")}</option><option value="aggregate">{t("aggregate")}</option>
        </select>}
        <Pager page={page} pages={pages} label={a("point")} change={setPage} />
        <Pager page={rosterPage} pages={rosterPages} label={t("students")} change={setRosterPage} />
      </>}
      <Button className="ml-auto" disabled={empty || saving} onClick={() => void save()}>
        {saving ? <Spinner /> : <Download className="size-4" strokeWidth={1.6} aria-hidden />}{pages > 1 || rosterPages > 1 ? t("pagePng") : t("png")}
      </Button>
    </div>
    {failed && <p role="alert" className="px-4 py-2 text-sm text-destructive">{t("failed")}</p>}
    <div key={`${kind}-${page}-${rosterPage}`} className="min-h-48 overflow-y-auto px-3 pb-4 sm:px-6 sm:pb-6">
      {empty ? <p role="status" className="py-8 text-center text-sm">{!points.length ? t("choose") : kind === "cloud" && points.some((p) => p.graded) ? t("noLoss") : t("empty")}</p>
        : <div className="overflow-hidden rounded-lg border border-border bg-card">
          <ScoreFigure {...chart} compact={compact} ref={compact ? undefined : figure} />
          {compact && <div hidden><ScoreFigure {...chart} compact={false} ref={figure} /></div>}
        </div>}
    </div>
  </>;
}
