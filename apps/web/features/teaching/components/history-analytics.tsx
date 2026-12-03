"use client";

import { useTeachingHistory, useTeachingMutations } from "../hooks/use-teaching-workflows";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { HistoricalStudent } from "@/shared/api/teaching";

import { formatScore, TeachingReadouts, TeachingStatus, TeachingTable } from "./teaching-shared";
import { HistoryCharts } from "./history-charts";

export function HistoricalAnalytics({ token }: { token: string }) {
  const t = useTranslations("teaching");
  const [baseline, setBaseline] = useState(true);
  const [cohort, setCohort] = useState("");
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<HistoricalStudent>();
  const params = new URLSearchParams({ baseline: String(baseline), cohortId: cohort, term, q: query }).toString();
  const model = useTeachingHistory(token, params);
  const filters = useTeachingHistory(token, "");
  const action = useTeachingMutations(token);
  const data = model.data;
  const students = data?.cohorts.flatMap((item) => item.students ?? []) ?? [];
  const allCohorts = filters.data?.overview.cohorts ?? [];
  return <section className="space-y-6">
    <div className="flex flex-wrap items-end gap-4">
      <label className="grid gap-2 text-sm">{t("term")}<select className="h-9 rounded-md border border-input bg-background px-3" value={term} onChange={(e) => { setTerm(e.target.value); setCohort(""); setSelected(undefined); }}><option value="">{t("all")}</option>{[...new Set(allCohorts.map((item) => item.term))].map((value) => <option key={value}>{value}</option>)}</select></label>
      <label className="grid gap-2 text-sm">{t("classroom")}<select className="h-9 max-w-72 rounded-md border border-input bg-background px-3" value={cohort} onChange={(e) => { setCohort(e.target.value); setSelected(undefined); }}>{<option value="">{t("all")}</option>}{allCohorts.filter((item) => !term || item.term === term).map((item) => <option key={item.id} value={item.id}>{item.term} · {item.name}</option>)}</select></label>
      <label className="flex h-9 items-center gap-2 text-sm"><input type="checkbox" checked={baseline} onChange={(e) => { setBaseline(e.target.checked); setSelected(undefined); }} />{t("baseline")}</label>
      <Button variant="outline" disabled={action.busy || !data?.overview.enrollments} onClick={() => void action.download(`history/export?${params}`, "historical-grades.xlsx")}>{t("exportGrades")}</Button>
    </div>
    <details><summary className="cursor-pointer text-sm">{t("historyMethod")}</summary><p className="py-3 text-sm leading-7">{t("historyDefinition")}</p><p className="text-sm leading-7">{t("comparisonNote")}</p></details>
    <form className="flex max-w-xl gap-3" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setSelected(undefined); }}>
      <Input aria-label={t("studentSearch")} placeholder={t("studentSearch")} value={search} onChange={(e) => setSearch(e.target.value)} />
      <Button type="submit">{t("search")}</Button>
    </form>
    <TeachingStatus error={action.error || model.error} loading={model.loading} />
    {!model.loading && data && <>
      <TeachingReadouts values={[{ label: t("cohorts"), value: data.overview.cohorts.length }, { label: t("enrollments"), value: data.overview.enrollments }, { label: t("people"), value: data.overview.people }]} />
      {!data.overview.enrollments && <p className="py-6 text-sm">{t("emptyHistory")}</p>}
      {!!data.overview.comparison.length && <HistoryCharts key={params} cohorts={[...data.overview.comparison].sort((a, b) => b.term.localeCompare(a.term) || a.name.localeCompare(b.name, "zh-CN", { numeric: true }))} />}
      <details><summary className="cursor-pointer py-3 text-base">{t("taskDetails")}</summary>
        <TeachingTable headers={[t("task"), t("exportedRecords"), t("submitted"), t("graded"), t("submissionRate"), t("mean")]}>{data.overview.assessments.map((item) => <tr key={item.kind + item.title}><td>{item.title}</td><td>{item.expected}</td><td>{item.submitted}</td><td>{item.graded}</td><td>{item.expected ? `${(100 * item.submitted / item.expected).toFixed(1)}%` : "—"}</td><td>{item.graded ? formatScore(item.scoreSum / item.graded) : "—"}</td></tr>)}</TeachingTable>
      </details>
      <details><summary className="cursor-pointer py-3 text-base">{t("resourceStatistics")}</summary><TeachingReadouts values={(["taskRecords", "completedTasks", "videoRecords", "watchedVideos", "watchMinutes"] as const).map((key) => ({ label: t(key), value: formatScore(data.overview.resources[key]) }))} /></details>
      <details><summary className="cursor-pointer py-3 text-base">{t("comparison")}</summary><p className="py-3 text-sm leading-7">{t("comparisonNote")}</p>
        <TeachingTable headers={[t("term"), t("classroom"), t("status"), t("enrollments"), t("originalGrade"), t("details")]}>
          {data.overview.comparison.map((item) => <tr key={item.id}><td>{item.term}</td><td>{item.name}</td><td>{t(item.baseline ? "completed" : "ongoing")}</td><td>{item.enrollments}</td><td>{formatScore(item.mean)}</td><td><Button variant="ghost" onClick={() => { setCohort(String(item.id)); setSelected(undefined); }}>{t("open")}</Button></td></tr>)}
        </TeachingTable>
        {data.overview.comparison.map((item) => <details key={item.id}><summary className="cursor-pointer py-3 text-sm">{item.term} · {item.name}</summary>
          <TeachingTable headers={[t("task"), t("submitted"), t("graded"), t("mean")]}>{item.assessments.map((a) => <tr key={a.kind + a.title}><td>{a.title}</td><td>{a.submitted} / {a.expected}</td><td>{a.graded}</td><td>{a.graded ? formatScore(a.scoreSum / a.graded) : "—"}</td></tr>)}</TeachingTable>
        </details>)}
      </details>
      {(cohort || query) && <TeachingTable headers={[t("number"), t("name"), t("term"), t("classroom"), t("originalGrade"), t("details")]}>{students.map((student) => <tr key={student.id}><td>{student.studentNumber || t("missingNumber")}</td><td>{student.name}</td><td>{student.term}</td><td>{student.cohortName}</td><td>{formatScore(student.final)}</td><td><Button variant="ghost" onClick={() => setSelected(student)}>{t("open")}</Button></td></tr>)}</TeachingTable>}
      {selected && <HistoryStudent student={selected} />}
    </>}
  </section>;
}
function HistoryStudent({ student }: { student: HistoricalStudent }) {
  const t = useTranslations("teaching");
  return <section className="space-y-6 border-t border-border py-6">
    <h2 className="font-display text-2xl">{student.name} · {student.studentNumber || t("missingNumber")}</h2>
    <p className="text-sm">{student.term} · {student.cohortName} · {t("originalGrade")} {formatScore(student.final)}</p>
    {(["profile", "progress", "discussion"] as const).map((label) => <details key={String(label)} open><summary className="cursor-pointer py-3 text-base">{t(String(label))}</summary><dl className="grid gap-3 sm:grid-cols-2">{Object.entries(student[label]).map(([key, value]) => <div key={key} className="flex justify-between gap-4 border-b border-border py-2 text-sm"><dt>{key}</dt><dd>{value || "—"}</dd></div>)}</dl></details>)}
    <TeachingTable headers={[t("component"), t("grade")]}>{Object.entries(student.scores).map(([key, score]) => <tr key={key}><td>{key}</td><td>{formatScore(score)}</td></tr>)}</TeachingTable>
    <TeachingTable headers={[t("task"), t("grade"), t("submittedAt"), t("status")]}>{student.results.map((item) => <tr key={item.sourceKey}><td>{item.title}</td><td>{formatScore(item.score)}</td><td>{item.submittedAt || "—"}</td><td>{item.status}</td></tr>)}</TeachingTable>
    <TeachingTable headers={[t("chapter"), t("resource"), t("details")]}>{student.resources.map((item, i) => <tr key={item.kind + item.title + i}><td>{item.chapter}</td><td>{item.title}</td><td>{Object.entries(item.values).map(([key, value]) => <p key={key}>{key}　{value || "—"}</p>)}</td></tr>)}</TeachingTable>
  </section>;
}
