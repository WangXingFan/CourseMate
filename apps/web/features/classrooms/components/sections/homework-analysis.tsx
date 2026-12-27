"use client";

import { ArrowLeft, ArrowRight, ArrowUp, ArrowDownWideNarrow } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { analyzeHomework, mostMissed, type HomeworkAnalysis, type HomeworkQuestionAnalysis } from "@/features/classrooms/model/homework-analysis";
import { cn } from "@/lib/utils";
import type { HomeworkReportResponse } from "@/shared/api/homeworks";
import { HomeworkQuestionDetails } from "./homework-question-details";

export function HomeworkAnalysisPanel({ report, onView }: { report: HomeworkReportResponse; onView: (id: string) => void }) {
  const t = useTranslations("classrooms.homework.analysis");
  const homework = useTranslations("classrooms.homework");
  const data = useMemo(() => analyzeHomework(report), [report]);
  const [ranked, setRanked] = useState(false);
  const [number, setNumber] = useState(1);
  const chart = useRef<HTMLElement>(null);
  const detail = useRef<HTMLElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const ordered = ranked ? mostMissed(data.questions) : data.questions;
  const position = ordered.findIndex((item) => item.number === number);
  const selected = ordered[position];

  function choose(item: HomeworkQuestionAnalysis) {
    setNumber(item.number);
    detail.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="min-w-0 space-y-6" data-homework-analysis>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-xl font-normal">{t("distribution")}</h3>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span>{t("submitted")} <span className="font-mono text-base">{data.submitted}/{data.expected}</span></span>
            <span>{t("average")} <span className="font-mono text-base text-primary">{data.average?.toFixed(1) ?? "—"}</span></span>
          </div>
        </div>
        {data.scores > 0 && <ScoreDistribution data={data} />}
        <details className="text-sm">
          <summary className="w-fit cursor-pointer text-primary">{t("definitions")}</summary>
          <p className="mt-2 border-l-2 border-primary pl-3 leading-6">{t("rules")}</p>
        </details>
      </section>
      {!data.submitted ? <p className="border-t py-8 text-center text-muted-foreground">{t("empty")}</p> : selected && (
        <>
          <section ref={chart} className="space-y-4 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="font-display text-xl font-normal">{t("accuracy")}</h3>
                <span className="text-sm text-muted-foreground">{homework("questionCount", { count: data.questions.length })}</span>
              </div>
              <Button variant={ranked ? "secondary" : "outline"} size="sm" aria-pressed={ranked} onClick={() => {
                setRanked(!ranked);
                const first = ranked ? data.questions[0] : mostMissed(data.questions)[0];
                setNumber(first.number);
                if (bars.current) bars.current.scrollLeft = 0;
              }}>
                <ArrowDownWideNarrow aria-hidden className="size-4" strokeWidth={1.5} />
                {ranked ? t("byNumber") : t("rank")}
              </Button>
            </div>
            <div className="flex gap-2">
              <div aria-hidden className="mt-6 flex h-32 shrink-0 flex-col justify-between text-right font-mono text-xs leading-none text-muted-foreground sm:h-40">
                {[100, 75, 50, 25, 0].map((tick) => <span key={tick} className="flex h-0 items-center justify-end">{tick}%</span>)}
              </div>
              <div ref={bars} className="min-w-0 flex-1 overflow-x-auto">
                <div className="relative flex gap-1 px-1 pb-1" style={{ minWidth: `${ordered.length * 3.7}rem` }}>
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 top-6 flex h-32 flex-col justify-between sm:h-40">
                    {[100, 75, 50, 25, 0].map((tick) => <span key={tick} className="border-t border-dashed border-border last:border-solid" />)}
                  </div>
                  {ordered.map((item) => {
                    const active = item.number === number;
                    const rate = item.accuracy == null ? "—" : `${Number(item.accuracy.toFixed(1))}%`;
                    return (
                      <button key={item.question.id} type="button" aria-pressed={active}
                        aria-label={t("pick", { number: item.number, rate, count: item.groups.incorrect.length })}
                        onClick={() => choose(item)}
                        className={cn("group relative flex min-w-0 flex-1 cursor-pointer flex-col items-center rounded-md font-mono text-xs outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset", active && "bg-primary/5 text-primary")}>
                        <span className="flex h-6 items-center">{rate}</span>
                        <span className="flex h-32 w-3/5 max-w-12 items-end sm:h-40">
                          <span className={cn("w-full rounded-t-sm group-hover:bg-primary", active ? "bg-primary" : "bg-chart-2/75", item.accuracy === 0 && "border-t-2 border-chart-2")}
                            style={{ height: `${item.accuracy ?? 0}%` }} />
                        </span>
                        <span className={cn("mt-1 grid h-8 min-w-8 place-items-center rounded-md px-1 text-sm", active && "bg-primary text-primary-foreground")}>{item.number}</span>
                        {ranked && <span className="py-1 text-xs">{t("errors", { count: item.groups.incorrect.length })}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
          <section ref={detail} className="min-w-0 space-y-4 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-normal">{t("detail", { number })}</h3>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={t("previous")} disabled={!position} onClick={() => choose(ordered[position - 1])}>
                  <ArrowLeft aria-hidden className="size-4" strokeWidth={1.5} />
                </Button>
                <Button variant="ghost" size="icon" aria-label={t("next")} disabled={position === ordered.length - 1} onClick={() => choose(ordered[position + 1])}>
                  <ArrowRight aria-hidden className="size-4" strokeWidth={1.5} />
                </Button>
                <Button variant="outline" size="sm" onClick={() => {
                  chart.current?.scrollIntoView({ block: "start" });
                  bars.current?.querySelector("button[aria-pressed=true]")?.scrollIntoView({ inline: "center", block: "nearest" });
                }}>
                  <ArrowUp aria-hidden className="size-4" strokeWidth={1.5} />{t("chart")}
                </Button>
              </div>
            </div>
            <HomeworkQuestionDetails key={selected.question.id} item={selected} onView={onView} />
          </section>
        </>
      )}
    </div>
  );
}

function ScoreDistribution({ data }: { data: HomeworkAnalysis }) {
  const t = useTranslations("classrooms.homework.analysis");
  return (
    <ol className="space-y-2.5">
      {data.bands.map((band) => {
        const share = band.count / data.scores * 100;
        return (
          <li key={band.min} className="grid grid-cols-[4rem_minmax(0,1fr)_4rem_3.5rem] items-center gap-2 text-right font-mono text-sm sm:gap-4">
            <span>{band.label}</span>
            <span className="h-3.5 rounded-sm bg-muted" aria-hidden>
              <span className="block h-full rounded-sm bg-chart-1" style={{ width: `${share}%` }} />
            </span>
            <span>{Number(share.toFixed(1))}%</span>
            <span>{t("people", { count: band.count })}</span>
          </li>
        );
      })}
    </ol>
  );
}
