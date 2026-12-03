"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import type { HistoricalCohortSummary } from "@/shared/api/teaching";
import { historyChartData, type HistoryKind, type HistoryMetric } from "../model/history-charts";
import { formatScore, TeachingTable } from "./teaching-shared";

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-5)", "var(--chart-4)", "var(--chart-3)"];
const axis = { fontSize: 14, fontFamily: "var(--font-mono)", fill: "var(--muted-foreground)" };
const tooltipStyle = { background: "var(--popover)", color: "var(--popover-foreground)", borderColor: "var(--border)", borderRadius: "var(--radius)", fontSize: 14 };
const bands = ["<60", "60–69", "70–79", "80–89", "90–100"];

export function HistoryCharts({ cohorts }: { cohorts: HistoricalCohortSummary[] }) {
  const t = useTranslations("teaching");
  const [kind, setKind] = useState<HistoryKind>("homework");
  const [metric, setMetric] = useState<HistoryMetric>("mean");
  const [selected, setSelected] = useState<number[]>(cohorts.slice(0, 4).map(c => c.id));
  const visible = cohorts.filter(c => selected.includes(c.id));
  const { trends, summaries } = historyChartData(visible, kind, metric);
  const distribution = summaries.map(c => ({ ...c, ...Object.fromEntries(c.distribution.map((n, i) => [`band${i}`, c.graded ? n * 100 / c.graded : null])) }));
  const percent = metric !== "mean";
  const valueLabel = (value: number) => `${value.toFixed(1)}${percent ? "%" : ""}`;
  const colorFor = (id: number) => colors[Math.max(0, cohorts.findIndex(c => c.id === id)) % colors.length];
  const dashFor = (id: number) => [undefined, "7 4", "2 4", "9 3 2 3"][Math.floor(Math.max(0, cohorts.findIndex(c => c.id === id)) / colors.length) % 4];
  return <section className="space-y-6 border-y border-border py-6" aria-label={t("historyCharts")}>
    <header className="flex flex-wrap items-center justify-between gap-4">
      <h2 className="font-display text-2xl">{t("historyCharts")}</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("assessmentType")}>{(["homework", "lab"] as const).map(value => <Button key={value} variant={kind === value ? "default" : "outline"} aria-pressed={kind === value} onClick={() => setKind(value)}>{t(value === "lab" ? "historicalLabs" : "historicalHomework")}</Button>)}</div>
    </header>
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("chartMetric")}>{(["mean", "submissionRate", "passRate"] as const).map(value => <Button key={value} variant={metric === value ? "secondary" : "ghost"} aria-pressed={metric === value} onClick={() => setMetric(value)}>{t(value)}</Button>)}</div>
    <details className="border-y border-border py-3">
      <summary className="cursor-pointer text-sm">{t("compareSelection", { selected: visible.length, total: cohorts.length })}</summary>
      <div className="my-4 flex gap-2"><Button variant="outline" onClick={() => setSelected(cohorts.map(c => c.id))}>{t("selectAllClasses")}</Button><Button variant="ghost" onClick={() => setSelected([])}>{t("clearSelection")}</Button></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{cohorts.map(c => <div key={c.id} className="flex items-center justify-between gap-2"><label className="flex min-w-0 items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-primary" checked={selected.includes(c.id)} onChange={e => setSelected(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} /><span>{c.term} · {c.name}</span></label><Button variant="ghost" onClick={() => setSelected([c.id])} aria-label={t("onlyClass", { name: c.name })}>{t("only")}</Button></div>)}</div>
    </details>
    {!visible.length ? <p className="py-8 text-sm">{t("selectClassToChart")}</p> : <>
      <div className="flex flex-wrap gap-x-6 gap-y-3" role="group" aria-label={t("chartLegend")}>{visible.map(c => <div key={c.id} className="flex items-center gap-2 text-sm"><svg width="28" height="12" aria-hidden="true"><line x1="0" x2="28" y1="6" y2="6" stroke={colorFor(c.id)} strokeWidth="2.5" strokeDasharray={dashFor(c.id)} /></svg><span>{c.term} · {c.name}</span></div>)}</div>
      <section className="space-y-4" aria-label={t("taskTrend")}>
        <div className="flex flex-wrap items-baseline justify-between gap-3"><h3 className="font-display text-xl">{t("taskTrend")}</h3><span className="font-mono text-sm">{t(metric)} · {percent ? "%" : "0–100"}</span></div>
        {!trends.length ? <p className="py-10 text-sm">{t("noAssessmentData")}</p> : <div className="overflow-x-auto"><div className="h-80" style={{ minWidth: Math.max(320, trends.length * 72) }}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 900, height: 320 }}>
            <LineChart data={trends} margin={{ top: 20, right: 28, bottom: 20, left: 0 }} accessibilityLayer>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 4" />
              <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} tickMargin={14} interval={0} tickFormatter={(value: string) => value.length > 12 ? `${value.slice(0, 11)}…` : value} />
              <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tick={axis} tickLine={false} axisLine={false} width={48} />
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => valueLabel(Number(value))} />
              {visible.map(c => <Line key={c.id} dataKey={`c${c.id}`} name={`${c.term} · ${c.name}`} type="linear" stroke={colorFor(c.id)} strokeDasharray={dashFor(c.id)} strokeWidth={2.5} dot={{ r: 4, strokeWidth: 2, fill: "var(--background)" }} activeDot={{ r: 6 }} connectNulls={false} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </div></div>}
      </section>
      {!!trends.length && <div className="grid gap-8 xl:grid-cols-2">
        <section className="min-w-0 space-y-4" aria-label={t("cohortChart")}><h3 className="font-display text-xl">{t("cohortChart")} · {t(metric)}</h3>
          <div className="overflow-x-auto"><div style={{ height: Math.max(240, summaries.length * 48 + 40), minWidth: 320 }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 560, height: 320 }}><BarChart data={summaries} layout="vertical" margin={{ top: 8, right: 32, bottom: 12, left: 4 }} accessibilityLayer>
              <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="2 4" /><XAxis type="number" domain={[0, 100]} tick={axis} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="label" width={160} tickFormatter={(value: string) => value.length > 18 ? `${value.slice(0, 17)}…` : value} tick={axis} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(value) => [valueLabel(Number(value)), t(metric)]} /><Bar dataKey="value" maxBarSize={22} radius={[0, 3, 3, 0]} isAnimationActive={false}>{summaries.map(c => <Cell key={c.id} fill={colorFor(c.id)} />)}</Bar>
            </BarChart></ResponsiveContainer>
          </div></div>
        </section>
        <section className="min-w-0 space-y-4 xl:border-l xl:border-border xl:pl-6" aria-label={t("scoreDistribution")}><h3 className="font-display text-xl">{t("scoreDistribution")}</h3>
          <div className="flex flex-wrap gap-3 text-sm">{bands.map((band, i) => <span key={band} className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: colors[i] }} />{band}</span>)}</div>
          <div className="overflow-x-auto"><div style={{ height: Math.max(240, summaries.length * 48 + 40), minWidth: 320 }}>
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 560, height: 320 }}><BarChart data={distribution} layout="vertical" margin={{ top: 8, right: 24, bottom: 12, left: 4 }} accessibilityLayer>
              <XAxis type="number" domain={[0, 100]} tick={axis} tickFormatter={v => `${v}%`} tickLine={false} axisLine={false} /><YAxis type="category" dataKey="label" width={160} tickFormatter={(value: string) => value.length > 18 ? `${value.slice(0, 17)}…` : value} tick={axis} tickLine={false} axisLine={false} /><Tooltip contentStyle={tooltipStyle} formatter={value => `${Number(value).toFixed(1)}%`} />
              {bands.map((band, i) => <Bar key={band} dataKey={`band${i}`} name={band} stackId="scores" fill={colors[i]} maxBarSize={22} isAnimationActive={false} />)}
            </BarChart></ResponsiveContainer>
          </div></div>
        </section>
      </div>}
      <details><summary className="cursor-pointer py-3 text-sm">{t("chartData")}</summary>
        <TeachingTable headers={[t("classroom"), t("exportedRecords"), t("submitted"), t("graded"), t(metric)]}>{summaries.map(c => <tr key={c.id}><td>{c.label}</td><td>{c.expected}</td><td>{c.submitted}</td><td>{c.graded}</td><td>{formatScore(c.value)}{c.value != null && percent ? "%" : ""}</td></tr>)}</TeachingTable>
        <TeachingTable headers={[t("task"), ...visible.map(c => `${c.term} · ${c.name}`)]}>{trends.map(row => <tr key={String(row.name)}><td>{row.name}</td>{visible.map(c => { const value = row[`c${c.id}`]; return <td key={c.id}>{typeof value === "number" ? valueLabel(value) : "—"}</td>; })}</tr>)}</TeachingTable>
      </details>
    </>}
    <details><summary className="cursor-pointer text-sm">{t("chartMethod")}</summary><p className="py-3 text-sm leading-7">{t("chartMethodText")}</p></details>
  </section>;
}
