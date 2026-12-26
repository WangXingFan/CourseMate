"use client";

import type { LabAttemptResponse } from "@deeix/api-contract";
import { Flag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatLabTime, questionRows, type LabActivitySummary } from "@/features/learning/model/lab-activity";
import { formatLabScore } from "@/features/learning/model/teacher-lab-report";

export function TeacherLabActivity({ summary, onSelectStudent }: { summary: LabActivitySummary; onSelectStudent: (id: string) => void }) {
  const t = useTranslations("learning.teacherExperiments");
  const a = useTranslations("learning.labActivity");
  const oral = useTranslations("learning.oralReview");
  const [query, setQuery] = useState("");
  const [reviewOnly, setReviewOnly] = useState(false);
  const rows = summary.rows.filter(({ student, review }) => (!reviewOnly || review) &&
    `${student.name} ${student.username}`.toLowerCase().includes(query.trim().toLowerCase()));
  const full = summary.fullScores;
  const readings: [string, string | number][] = [
    [a("timed"), summary.complete],
    [a("average"), formatLabTime(summary.average)],
    [a("fastest"), formatLabTime(summary.fastest)],
    [a("full", { count: full.length }), full.length > 1 ? `${formatLabTime(full[0])} – ${formatLabTime(full[full.length - 1])}` : formatLabTime(full[0] ?? null)],
  ];
  const bins = [0, 5, 10, 15, 20];
  return <div className="min-w-0 space-y-5" data-lab-activity>
    <dl className="grid grid-cols-2 gap-5 border-y border-border py-5 lg:grid-cols-4">
      {readings.map(([label, value]) => <div key={label} className="border-l-2 border-primary pl-4">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="mt-2 font-mono text-lg tabular-nums">{value}</dd>
      </div>)}
    </dl>
    <details className="space-y-4">
      <summary className="cursor-pointer text-sm">{a("comparison")}</summary>
      {full.length > 0 && <div className="space-y-3">
        <h5 className="font-display text-lg font-normal">{a("distribution")}</h5>
        <dl className="space-y-2">{bins.map((from, i) => {
          const to = bins[i + 1];
          const count = full.filter((ms) => ms >= from * 60000 && (to === undefined || ms < to * 60000)).length;
          return <div key={from} className="grid grid-cols-[6rem_1fr] items-center gap-4 text-sm">
            <dt className="font-mono">{to === undefined ? `≥ ${from}` : `${from} – <${to}`}</dt>
            <dd className="flex items-center gap-3">
              <div className="h-2 flex-1 bg-muted"><div className="h-full bg-primary" style={{ width: `${100 * count / full.length}%` }} /></div>
              <span className="min-w-8 font-mono">{count}</span>
            </dd>
          </div>;
        })}</dl>
      </div>}
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        {summary.tasks.map((task, i) => <div key={i + 1} className="border-t border-border pt-3">
          <h5 className="font-display text-lg font-normal">{t("taskNumber", { number: i + 1 })}</h5>
          <dl className="my-3 grid grid-cols-3 gap-2 text-sm">
            {Object.entries({ mean: task.average, median: task.median, shortest: task.times[0] ?? null }).map(([key, value]) =>
              <div key={key}><dt className="text-muted-foreground">{a(key)}</dt><dd className="font-mono">{formatLabTime(value)}</dd></div>)}
          </dl>
          {Array.from(task.fields, ([id, item]) => <div key={id} className="flex justify-between gap-3 py-1 text-sm">
            <span>{item.label}</span>
            <span className="whitespace-nowrap font-mono">{item.correct}/{item.count} · {Math.round(100 * item.correct / item.count)}%</span>
          </div>)}
        </div>)}
      </div>
    </details>
    <details className="space-y-2 text-sm leading-6">
      <summary className="cursor-pointer">{a("rules")}</summary>
      <p>{a("timingRule")}</p><p>{a("reviewRule")}</p><p>{a("limits")}</p><p>{a("focusRule")}</p>
    </details>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
      <h4 className="font-display text-xl font-normal">{a("firstAttempts")}</h4>
      <div className="flex flex-wrap items-center gap-3">
        <Input aria-label={t("search")} placeholder={t("search")} value={query} onChange={(event) => setQuery(event.target.value)} className="w-52 max-w-full" />
        <Button variant={reviewOnly ? "default" : "outline"} aria-pressed={reviewOnly} onClick={() => setReviewOnly(!reviewOnly)}>{a("reviewOnly", { count: summary.reviewCount })}</Button>
      </div>
    </div>
    <Table>
      <TableHeader><TableRow>
        <TableHead>{t("name")} / {t("studentNumber")}</TableHead>
        <TableHead>{a("review")}</TableHead><TableHead>{a("total")}</TableHead><TableHead>{t("score")}</TableHead>
        {summary.tasks.map((_, i) => <TableHead key={i + 1}>{t("taskNumber", { number: i + 1 })}</TableHead>)}
        <TableHead>{a("leaves")}</TableHead><TableHead stickyEnd className="text-right">{t("answerSheet")}</TableHead>
      </TableRow></TableHeader>
      <TableBody>{rows.map((row) => <TableRow key={row.student.id}>
        <TableCell>{row.student.name}<div className="font-mono text-xs text-muted-foreground">{row.student.username}</div></TableCell>
        <TableCell className="whitespace-normal">
          {row.review ? <div className="flex min-w-32 gap-2 font-medium text-primary">
            <Flag aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.6} />
            <ul className="space-y-1">
              {row.fastTasks.length >= 2 && <li>{a("fast", { tasks: row.fastTasks.join(", ") })}</li>}
              {row.webDriver && <li>{a("webDriver")}</li>}
              {row.untrusted >= 2 && <li>{a("synthetic", { count: row.untrusted })}</li>}
              {row.rapid >= 3 && <li>{a("rapid", { count: row.rapid })}</li>}
            </ul>
          </div> : row.samples ? a("noFlag") : row.first.some(Boolean) ? a("noInteraction") : "—"}
          {row.lastReview && <div className="mt-1 whitespace-nowrap text-sm">{oral("latest", { outcome: oral(row.lastReview.outcome) })}</div>}
        </TableCell>
        <TableCell className="font-mono">{formatLabTime(row.total)}
          {row.totalRank && <div className="font-sans text-xs text-muted-foreground">{a("speedRank", { rank: row.totalRank })}</div>}
        </TableCell>
        <TableCell className="font-mono">{formatLabScore(row.student.grade.total)}
          {row.student.grade.focusExceeded && <div className="font-sans text-xs text-destructive">{t("focusExceeded")}</div>}
        </TableCell>
        {row.times.map((ms, index) => <TableCell key={row.student.grade.tasks[index].id} className="font-mono">
          {formatLabTime(ms)}
          {row.ranks[index] && <div className="font-sans text-xs text-muted-foreground">{a("speedRank", { rank: row.ranks[index] })}</div>}
        </TableCell>)}
        <TableCell className="font-mono">{row.student.grade.focusLeaves}/{row.student.grade.focusLimit}
          {row.leaves > row.student.grade.focusLeaves && <div className="font-sans text-xs text-muted-foreground">{a("allLeaves", { count: row.leaves })}</div>}
        </TableCell>
        <TableCell stickyEnd className="text-right"><Button variant="outline" onClick={() => onSelectStudent(row.student.id)}>{t("viewStudent")}</Button></TableCell>
      </TableRow>)}</TableBody>
    </Table>
    {!rows.length && <p className="py-6 text-center text-sm">{t("noMatches")}</p>}
  </div>;
}

export function LabAttemptActivity({ attempt }: { attempt: LabAttemptResponse }) {
  const t = useTranslations("learning.labActivity");
  const locale = useLocale();
  const time = (at: string) => new Date(at).toLocaleString(locale);
  return <section className="min-w-0 space-y-3 text-sm">
    <div className="flex flex-wrap gap-x-5 gap-y-2">
      <span>{t("startedAt", { time: time(attempt.startedAt) })}</span>
      {attempt.submittedAt && !attempt.reset && !attempt.disqualified && <span>{t("submittedAt", { time: time(attempt.submittedAt) })}</span>}
    </div>
    {attempt.questionActivity?.length ? <Table>
      <TableHeader><TableRow>
        {["question", "interval", "inputCount", "inputSpan", "saveDelay", "signals", "edited"].map((key) => <TableHead key={key}>{t(key)}</TableHead>)}
      </TableRow></TableHeader>
      <TableBody>{questionRows(attempt).filter(({ activity }) => activity).map(({ field, index, elapsed, activity }) => {
        const sample = activity?.interaction;
        const signals = [sample?.webDriver && t("webDriver"), sample?.untrusted && t("untrusted")].filter(Boolean);
        return <TableRow key={field.id}>
          <TableCell className="max-w-52 whitespace-normal">{index + 1}. {field.label}</TableCell>
          <TableCell className="font-mono">{elapsed === null ? "—" : (elapsed / 1000).toFixed(2)}</TableCell>
          <TableCell className="font-mono">{sample?.inputCount ?? "—"}</TableCell>
          <TableCell className="font-mono">{sample && sample.inputCount > 1 ? sample.inputSpanMs : "—"}</TableCell>
          <TableCell className="font-mono">{sample?.inputCount ? sample.saveDelayMs : "—"}</TableCell>
          <TableCell>{sample ? signals.join(" · ") || "—" : t("missing")}</TableCell>
          <TableCell>{activity?.lastEditedAt ? time(activity.lastEditedAt) : "—"}</TableCell>
        </TableRow>;
      })}</TableBody>
    </Table> : <p>{attempt.submittedAt ? t("noQuestions") : t("awaitingSave")}</p>}
  </section>;
}
