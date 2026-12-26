"use client";

import type { TeachingReportResponse } from "@deeix/api-contract";
import { Download, FileChartColumn, Printer, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { type PointScoreScope, useLearningTeachingReport } from "../hooks/use-learning-point-export";
import { goals, percentage } from "../model/goal-scores";
import { pairedChange, teachingAnalysis } from "../model/teaching-report";
import { downloadTeachingReport, reportStyles } from "../model/teaching-report-document";
import { useMasteryPeriodLabel } from "./shared/mastery-period-filter";

const bandLabels = ["≥90", "80–90", "70–80", "60–70", "<60"];
const rate = (value?: number | null) => value == null ? "—" : `${Number(value.toFixed(2))}%`;
const score = (n: number) => Number(n.toFixed(2));
type Analysis = ReturnType<typeof teachingAnalysis>;
type Notes = { actions: string; results: string };

export function TeachingReport({ disabled, ...scope }: PointScoreScope & { disabled?: boolean }) {
  const t = useTranslations("learning.teachingReport");
  const [notes, setNotes] = useState<Notes>({ actions: "", results: "" });
  return <Dialog>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" disabled={disabled}>
        <FileChartColumn className="size-4" strokeWidth={1.6} aria-hidden />{t("open")}
      </Button>
    </DialogTrigger>
    <DialogContent data-teaching-dialog aria-describedby={undefined}
      className="flex max-h-[94svh] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-[1024px]">
      <ReportReader scope={scope} notes={notes} setNotes={setNotes} />
    </DialogContent>
  </Dialog>;
}

function ReportReader({ scope, notes, setNotes }: { scope: PointScoreScope; notes: Notes; setNotes: (notes: Notes) => void }) {
  const { data, error, retry } = useLearningTeachingReport(scope);
  const t = useTranslations("learning.teachingReport");
  const m = useTranslations("learning.mastery");
  const a = useTranslations("learning.attainment");
  const locale = useLocale();
  const period = useMasteryPeriodLabel(scope.period);
  const article = useRef<HTMLElement>(null);
  const [generated] = useState(() => new Date().toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" }));
  const subject = data && scope.studentID ? `${data.students[0].name} · ${data.students[0].username}` : a("all");
  return <>
    <style>{reportStyles}</style>
    <div data-report-toolbar className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-3 sm:px-6">
      <DialogTitle className="mr-auto font-display text-lg font-normal">{t("preview")}</DialogTitle>
      <div className="order-last flex w-full flex-wrap gap-2 sm:order-none sm:w-auto">
        <Button variant="outline" disabled={!data} onClick={() => window.print()}>
          <Printer className="size-4" strokeWidth={1.5} aria-hidden />{t("print")}
        </Button>
        <Button disabled={!data} onClick={() => {
          if (article.current && data) downloadTeachingReport(article.current, locale, `${data.classroomName}_${subject}_${t("title")}`);
        }}><Download className="size-4" strokeWidth={1.5} aria-hidden />{t("download")}</Button>
      </div>
      <DialogClose asChild><Button variant="ghost" size="icon" aria-label={t("close")}><X className="size-5" strokeWidth={1.5} aria-hidden /></Button></DialogClose>
    </div>
    {error ? <div className="flex items-center gap-4 p-6"><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={retry}>{m("retry")}</Button></div>
      : !data ? <div role="status" className="flex items-center gap-2 p-6 text-sm"><Spinner />{m("loading")}</div>
      : <div data-report-scroll className="min-h-0 overflow-y-auto">
        <article ref={article} className="teaching-paper">
          <h1>{t("title")}</h1>
          <div className="scope"><span>{data.classroomName}</span><span>{subject}</span><span>{period}</span><span>{t("generated", { date: generated })}</span></div>
          <ReportBody data={data} />
          <h2><span>05</span>{t("record")}</h2>
          <p data-report-toolbar className="rule">{t("local")}</p>
          {(["actions", "results"] as const).map((key) => <div className="note-field" key={key}>
            <h3>{t(key)}</h3>
            <Textarea aria-label={t(key)} value={notes[key]} onChange={(event) => setNotes({ ...notes, [key]: event.target.value })} />
            <div className="notes notes-preview">{notes[key] || "—"}</div>
          </div>)}
        </article>
      </div>}
  </>;
}

export const ReportBody = memo(function ReportBody({ data }: { data: TeachingReportResponse }) {
  const t = useTranslations("learning.teachingReport");
  const a = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const analysis = useMemo(() => teachingAnalysis(data), [data]);
  const { attainment, weights } = data;
  const { graded, submitted, assessed, uncovered, lost, missing } = analysis;
  const total = data.students.length;
  return <>
    <h2><span>01</span>{a("title")}</h2>
    <dl>
      <div><dt>{a("overall")}</dt><dd>{attainment.overall == null ? a("pending") : rate(attainment.overall)}</dd></div>
      <div><dt>{t("sample")}</dt><dd>{graded} / {total}</dd></div>
      <div><dt>{t("submitted")}</dt><dd>{submitted}</dd></div>
      <div><dt>{t("coverage")}</dt><dd>{assessed.length} / {data.points.length}</dd></div>
    </dl>
    <table aria-label={a("title")}>
      <thead><tr><th>{a("objective")}</th><th>{a("weight")}</th><th>{t("marks")}</th><th>{a("rate")}</th></tr></thead>
      <tbody>{goals.map((key, i) => {
        const item = attainment.scores[i];
        return <tr key={key}>
          <td>{g(key)}</td><td>{weights[key]}%</td>
          <td>{item.possible ? `${score(item.earned)} / ${score(item.possible)}` : "—"}</td>
          <td>{item.possible ? rate(percentage(item)) : a("pending")}</td>
        </tr>;
      })}</tbody>
    </table>
    {attainment.overall == null && <p className="rule">{a("incomplete")}</p>}
    <p className="rule">{a("rule")}</p>
    <h2><span>02</span>{t("diagnosis")}</h2>
    <p>{t("counts", { lost, missing, count: uncovered.length })}</p>
    <p className="rule">{t("basis")}</p>
    {analysis.weak.map(({ point, objective, rate: value, question }) => <div className="action" key={`${point.number}-${objective.goal}`}>
      <h3><a href={`#evidence-${point.number}`}>{point.title}</a> · {g(objective.goal)} · {rate(value)}</h3>
      <p>{t("focus", { question, lost: objective.lost, count: objective.submitted })}</p>
      <p>{t(`advice.${objective.goal}`)}</p>
    </div>)}
    {!analysis.weak.length && <p className="rule">{submitted ? t("noWeak") : t("noSubmitted")}</p>}
    {missing > 0 && <div className="action"><h3>{t("late")}</h3>
      <p>{t("lateAction")}</p>
      <p>{assessed.filter((group) => group.missing).map(({ point, missing }) => <span key={point.number}> <a href={`#evidence-${point.number}`}>{point.number}</a> ×{missing}　</span>)}</p>
    </div>}
    {uncovered.length > 0 && <details>
      <summary>{t("uncovered", { count: uncovered.length })}</summary>
      {uncovered.map(({ point }) => <div key={point.number}>{point.title}</div>)}
    </details>}
    {assessed.some(({ point }) => point.graded < total) && <p className="rule">{t("incompleteRoster")}</p>}
    <h2><span>03</span>{t("comparison")}</h2>
    {assessed.length ? <PointBreakdown groups={assessed} students={data.students} /> : <p>{t("noGrades")}</p>}
    <h2><span>04</span>{t("practice")}</h2>
    <Practices items={data.practices} />
  </>;
});

function PointBreakdown({ groups, students }: { groups: Analysis["assessed"]; students: TeachingReportResponse["students"] }) {
  const t = useTranslations("learning.teachingReport");
  const c = useTranslations("learning.charts");
  const a = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" });
  return <>
    <p className="rule">{t("bands")} <span className="screen-only">{t("expand")}</span></p>
    <div className="chart-row chart-key">
      <span>{a("point")}</span><span>{c("average")}</span>
      <span className="bands">{bandLabels.map((label) => <span key={label}>{label}</span>)}</span>
    </div>
    {groups.map(({ point, students: graded, entries, lost, missing }) => <details key={point.number}>
      <summary className="chart-row">
        <span><strong>{point.title}</strong>
          <span className="point-meta">{t("pointCounts", { graded: point.graded, empty: students.length - point.graded, lost, missing })}</span>
        </span>
        <span className="score-bar" role="img" aria-label={`${c("average")} ${rate(point.average)}`}><span className="track"><i style={{ width: rate(point.average) }} /></span>{rate(point.average)}</span>
        <span className="bands">{point.bands.map((count, i) => <span key={bandLabels[i]} data-band={bandLabels[i]}>{count}</span>)}</span>
      </summary>
      <div className="entries" id={`evidence-${point.number}`}>
        <h3>{a("evidence")} · {c("aggregate")} {rate(point.aggregate)}</h3>
        <p>{goals.map((key) => `${g(key)} ${point[key] == null ? c("unrated") : rate(point[key])}`).join("　")}</p>
        {students.length > point.graded && <p>{c("noRecord", { count: students.length - point.graded })} · {students.filter((s) => !graded.has(s.username)).map((s) => `${s.name} (${s.username})`).join("、")}</p>}
        {entries.map(({ student, item }) => <div className="entry" key={`${student.username}/${item.stage}/${item.questionId}`}>
          <strong>{student.name} ({student.username})</strong>
          {item.missing ? t("late") : item.earned < item.possible ? t("loss") : t("full")} · {score(item.earned)} / {score(item.possible)}
          <p>{a(item.stage)} · {g(item.goal)} · {date.format(new Date(item.at))} · {item.questionId}</p>
          <p>{item.label}</p>
        </div>)}
      </div>
    </details>)}
  </>;
}

function Practices({ items }: { items: TeachingReportResponse["practices"] }) {
  const t = useTranslations("learning.teachingReport");
  const p = useTranslations("classrooms.activities.goalComparison");
  const g = useTranslations("learning.goals");
  const period = useTranslations("learning.mastery.period");
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" });
  if (!items.length) return <p>{t("noPractice")}</p>;
  return <>
    <p className="rule">{t("practiceScope")} {p("method")}</p>
    {items.map(({ title, comparison: c, quizId, closedAt }) => {
      const change = pairedChange(c);
      const end = date.format(Date.parse(c.endAt) - 1);
      const range = c.startAt ? period("range", { start: date.format(Date.parse(c.startAt)), end }) : period("until", { end });
      return <div className="practice" key={quizId}>
        <h3>{title} · {date.format(Date.parse(closedAt))}</h3>
        <p>{c.title} · {g(c.goal)} · {p("baseline", { range })}</p>
        <p>{t("pairs", { paired: c.paired, missing: c.beforeOnly + c.afterOnly + c.neither, before: c.beforeOnly, after: c.afterOnly, neither: c.neither })}</p>
        {change == null ? <p>{p("noPairs")}</p> : <p><strong>{p("before")} {rate(c.beforeRate)} → {p("after")} {rate(c.afterRate)} · {p("change")} {change}</strong></p>}
      </div>;
    })}
  </>;
}
