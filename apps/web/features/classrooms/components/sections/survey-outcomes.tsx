"use client";

import type { EntrySurveyReportResponse } from "@deeix/api-contract";
import { Download, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { downloadBlob } from "@/shared/lib/export-download";
import { useClassroomSurveyOutcomes } from "../../hooks/use-classroom-survey-outcomes";
import { outcomeGoals, surveyOutcomeAnalysis, surveyOutcomeCSV } from "../../model/survey-outcomes";

type Props = { token: string; classID: string; survey: EntrySurveyReportResponse };
const percent = (value: number | null | undefined) => value == null ? "—" : `${value.toFixed(1)}%`;

export function SurveyOutcomes({ token, classID, survey }: Props) {
  const t = useTranslations("classrooms.outcomes");
  const locale = useLocale();
  const model = useClassroomSurveyOutcomes(token, classID);
  const [search, setSearch] = useState("");
  const [cohort, setCohort] = useState("all");
  const studentDetails = useRef<HTMLDetailsElement>(null);
  const analysis = useMemo(() => model.source ? surveyOutcomeAnalysis(survey, model.source) : undefined, [survey, model.source]);
  const scope = model.id === "live" ? t("live") : model.headers.find((h) => h.id === model.id);
  const sourceLabel = typeof scope === "string" ? scope : scope ? `${scope.term} · ${scope.title}` : model.id;
  const label = (correct: number | null) => correct == null ? t("noBaseline") : t("cohort", { n: correct, total: survey.diagnostics.length });
  const rows = analysis?.rows.filter((r) => (cohort === "all" || cohort === String(r.correct)) &&
    `${r.name} ${r.username}`.toLowerCase().includes(search.toLowerCase().trim()));
  function exportCSV() {
    if (!analysis) return;
    const data: (string | number)[][] = [
      [t("title"), sourceLabel], [t("surveyVersion"), survey.form.id], [t("rules")],
      [t("sourceID"), model.source?.id ?? ""],
      ...(typeof scope === "object" ? [
        [t("startAt"), scope.startAt ?? ""], [t("endAt"), scope.endAt ?? ""],
        [t("savedAt"), scope.createdAt], [t("gradingRules"), scope.rules],
      ] : []),
      [t("diagnosticIDs"), survey.diagnostics.map((d) => d.questionId).join(" / ")],
      [t("matched"), analysis.paired, t("noOutcome"), analysis.noOutcome, t("noBaseline"), analysis.noBaseline],
      [t("cohortHeading"), t("people"), t("assessed"), t("noOutcome"), t("allMissing"),
        ...outcomeGoals.flatMap((g) => [t(g), t("sample")]), t("pairPeople"), t("pairItems"), t("before"), t("after"), t("change")],
      ...analysis.cohorts.map((c) => [label(c.correct), c.total, c.assessed, c.missing, c.allMissing,
        ...c.averages.flatMap((a) => [a.value ?? "", a.n]), c.paired, c.pairs, c.before ?? "", c.after ?? "",
        c.before == null || c.after == null ? "" : c.after - c.before]),
      [], [t("student"), t("account"), t("baselineStatus"), t("cohortHeading"), t("outcomeStatus"),
        ...outcomeGoals.map((g) => t(g)), t("pairItems"), t("before"), t("after")],
      ...analysis.rows.map((r) => [r.name, r.username, t(r.baselineStatus), label(r.correct),
        t(!r.assessed ? "noOutcome" : r.allMissing ? "allMissing" : "assessed"),
        ...outcomeGoals.map((g) => r.rates[g] ?? ""), r.pairs.length, r.before ?? "", r.after ?? ""]),
    ];
    downloadBlob(new Blob([surveyOutcomeCSV(data)], { type: "text/csv;charset=utf-8" }), `${survey.form.title}_${t("title")}.csv`);
  }
  return <section className="space-y-6 py-5">
    <div className="flex flex-wrap items-end gap-3">
      <label className="grid w-full min-w-0 flex-1 basis-full gap-2 text-sm sm:basis-64">{t("source")}
        <select className="h-9 w-full min-w-0 rounded-md border border-input bg-card px-2" value={model.id} onChange={(e) => setID(e.target.value)}>
          <option value="live">{t("live")}</option>
          {model.headers.map((h) => <option key={h.id} value={h.id}>{h.term} · {h.title} · {new Date(h.createdAt).toLocaleDateString(locale)}</option>)}
        </select>
      </label>
      <Button type="button" variant="outline" disabled={model.loading} onClick={model.refresh}><RefreshCw className="size-4" aria-hidden />{t("refresh")}</Button>
      <Button type="button" variant="outline" disabled={!analysis || model.loading || !!model.error} onClick={exportCSV}><Download className="size-4" aria-hidden />{t("export")}</Button>
    </div>
    {model.error && <p role="alert" className="text-sm text-destructive">{model.error}</p>}
    {model.loading && <Spinner className="size-5" />}
    {analysis && <>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {([["baseline", analysis.baseline], ["matched", analysis.paired], ["noOutcome", analysis.noOutcome], ["noBaseline", analysis.noBaseline]] as const).map(([key, value]) => <div key={key} className="border-l-2 border-primary pl-3">
          <dt className="text-sm">{t(key)}</dt><dd className="mt-1 font-mono text-xl">{value}</dd>
        </div>)}
      </dl>
      <details className="border-y py-3 text-sm">
        <summary className="cursor-pointer">{t("rulesTitle")}</summary>
        <p className="mt-3 leading-relaxed">{t("rules")}</p>
        {model.source?.cutoff && <p className="mt-2">{t("cutoff", { time: new Date(model.source.cutoff).toLocaleString(locale), n: analysis.late })}</p>}
      </details>
      <section className="space-y-3">
        <h3 className="font-display text-xl font-normal">{t("cohortHeading")}</h3>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-card"><tr>
              {["cohortHeading", "people", "assessed", "noOutcome", "allMissing", ...outcomeGoals].map((key) => <th key={key} className="p-3 font-medium">{t(key)}</th>)}
            </tr></thead>
            <tbody className="divide-y">{analysis.cohorts.map((c) => <tr key={String(c.correct)}>
              <td className="p-3"><button type="button" className="cursor-pointer text-primary underline underline-offset-4" onClick={() => {
                setCohort(String(c.correct));
                if (studentDetails.current) {
                  studentDetails.current.open = true;
                  studentDetails.current.scrollIntoView({ block: "start" });
                }
              }}>{label(c.correct)}</button></td>
              {[c.total, c.assessed, c.missing, c.allMissing].map((value, i) => <td key={["total", "assessed", "missing", "allMissing"][i]} className="p-3 font-mono">{value}</td>)}
              {c.averages.map((a) => <td key={a.goal} className="p-3"><span className="font-mono">{percent(a.value)}</span><span className="ml-2">{t("n", { n: a.n })}</span></td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="space-y-3">
        <h3 className="font-display text-xl font-normal">{t("pairedHeading")}</h3>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-card"><tr>{["cohortHeading", "pairPeople", "pairItems", "before", "after", "change"].map((key) => <th key={key} className="p-3 font-medium">{t(key)}</th>)}</tr></thead>
            <tbody className="divide-y">{analysis.cohorts.map((c) => <tr key={String(c.correct)}>
              <td className="p-3">{label(c.correct)}</td><td className="p-3 font-mono">{c.paired}</td><td className="p-3 font-mono">{c.pairs}</td>
              <td className="p-3 font-mono">{percent(c.before)}</td><td className="p-3 font-mono">{percent(c.after)}</td>
              <td className="p-3 font-mono">{c.before == null || c.after == null ? "—" : `${c.after > c.before ? "+" : ""}${(c.after - c.before).toFixed(1)}`}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>
      <details ref={studentDetails} className="border-y py-4">
        <summary className="cursor-pointer font-display text-xl font-normal">{t("students")}</summary>
        <div className="my-4 flex flex-wrap gap-3">
          <Input aria-label={t("search")} placeholder={t("search")} value={search} onChange={(e) => setSearch(e.target.value)} className="sm:max-w-xs" />
          <label className="flex items-center gap-2 text-sm">{t("cohortHeading")}
            <select className="h-9 rounded-md border bg-card px-2" value={cohort} onChange={(e) => setCohort(e.target.value)}>
              <option value="all">{t("all")}</option>
              {analysis.cohorts.map((c) => <option key={String(c.correct)} value={String(c.correct)}>{label(c.correct)}</option>)}
            </select>
          </label>
        </div>
        <ul className="divide-y">{rows?.map((r) => <li key={r.id} className="space-y-3 py-4">
          <div className="flex flex-wrap items-baseline gap-3"><span className="font-display text-lg font-normal">{r.name}</span><span className="font-mono text-sm">{r.username}</span><span className="text-sm">{t(r.baselineStatus)} · {label(r.correct)}</span></div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {r.assessed ? outcomeGoals.map((g) => <span key={g}>{t(g)} <span className="font-mono">{percent(r.rates[g])}</span></span>) : <span>{t("noOutcome")}</span>}
            {r.allMissing && <span>{t("allMissing")}</span>}
            {r.archiveOnly && <span>{t("archiveOnly")}</span>}
            {r.currentOnly && model.id !== "live" && <span>{t("currentOnly")}</span>}
          </div>
          {!!r.pairs.length && <p className="text-sm">{t("pairItems")} {r.pairs.length} · {percent(r.before)} → {percent(r.after)}</p>}
        </li>)}</ul>
        {rows?.length === 0 && <p className="py-5 text-sm">{t("empty")}</p>}
      </details>
    </>}
  </section>;

  function setID(id: string) {
    setCohort("all");
    model.setID(id);
  }
}
