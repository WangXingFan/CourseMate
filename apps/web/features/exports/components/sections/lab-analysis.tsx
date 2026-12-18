"use client";

import { Download, ListChecks } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { REPORT_COURSES } from "@/features/exports/hooks/use-export-center";

import type { AnalysisFormat } from "@/shared/api/exports";
import { useExportLabAnalysis, type AnalysisProps } from "@/features/exports/hooks/use-export-lab-analysis";

const selectStyle = "h-9 min-w-0 w-full rounded-md border border-input bg-background px-3";
const formats: AnalysisFormat[] = ["effects", "skills", "data"];

export function LabAnalysis(props: AnalysisProps) {
  const { disabled } = props;
  const t = useTranslations("classrooms.exports.analysis");
  const courseLabel = useTranslations("classrooms.exports.courses");
  const { courses, setCourses, ongoing, setOngoing, threshold, setThreshold, samples, setSamples, source, setSource, cohorts, cohort, setCohort, mapping, setMapping, setFile, name, setName, pending, preview, setPreview, error, setError, tests, selected, duplicate, invalidFile, invalidNumbers, invalid, run } = useExportLabAnalysis(props);
  return <section aria-labelledby="lab-analysis-title" className="space-y-5 border-t border-border pt-7 text-sm">
    <h2 className="font-display text-2xl font-normal" id="lab-analysis-title">{t("title")}</h2>
    <fieldset className="min-w-0 space-y-4" disabled={disabled || !!pending} onChange={() => { setPreview(undefined); setError(""); }}>
      <legend className="sr-only">{t("range")}</legend>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {REPORT_COURSES.map(({ id }) => <label key={id} className="flex items-center gap-2">
          <input type="checkbox" className="size-4 accent-primary" checked={courses.includes(id)} onChange={(e) => setCourses(e.target.checked ? [...courses, id] : courses.filter((item) => item !== id))} />
          {courseLabel(id)}
        </label>)}
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />{t("ongoing")}</label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <label className="grid min-w-0 gap-2">{t("source")}
          <select className={selectStyle} value={source} onChange={(e) => { setSource(e.target.value); setFile(undefined); setCohort(""); setMapping({}); }}>
            {["none", "history", "upload"].map((value) => <option value={value} key={value}>{t(value)}</option>)}
          </select>
        </label>
        <label className="grid gap-2">{t("threshold")}<Input type="number" min="0.01" max="100" step="0.01" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
        <label className="grid gap-2">{t("samples")}<Input type="number" min="1" max="30" value={samples} onChange={(e) => setSamples(e.target.value)} /></label>
      </div>
      {source === "history" && <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-2">{t("cohort")}
          <select value={cohort} className={selectStyle} onChange={(e) => { setCohort(e.target.value); setMapping({}); }}>
            <option value="">{t(cohorts?.length === 0 ? "empty" : "select")}</option>
            {cohorts?.map((item) => <option value={item.id} key={item.id}>{item.term} · {item.name}</option>)}
          </select>
        </label>
        {cohort && selected.map(({ id }) => <label key={id} className="grid min-w-0 gap-2">{t("mapping", { lab: id })}
          <select className={selectStyle} value={mapping[id] ?? ""} onChange={(e) => setMapping({ ...mapping, [id]: e.target.value })}>
            <option value="">{t("unmatched")}</option>
            {tests.map((test) => <option key={test.title} value={test.title}>{test.title} ({test.graded})</option>)}
          </select>
        </label>)}
      </div>}
      {source === "upload" && <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-2">{t("name")}<Input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="grid min-w-0 gap-2">{t("file")}<Input type="file" accept=".xlsx" onChange={(e) => setFile(e.target.files?.[0])} /></label>
        <p className="sm:col-span-2">{t("template")}</p>
      </div>}
      {(duplicate || invalidFile || invalidNumbers) && <p role="alert" className="text-destructive">{t(duplicate ? "duplicate" : invalidFile ? "tooLarge" : "thresholdError")}</p>}
      <Button disabled={!!invalid || disabled || !!pending} type="button" onClick={() => void run("preview")}>
        {pending === "preview" ? <Spinner /> : <ListChecks aria-hidden className="size-4" strokeWidth={1.5} />}{t("preview")}
      </Button>
    </fieldset>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {preview && <div className="space-y-4">
      <p role="status" className="border-l-2 border-primary pl-3">{t("summary", { students: preview.students, records: preview.records, samples: preview.samples })}</p>
      {preview.baseline && <p>{t("matched", { name: preview.baseline })}</p>}
      <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-left tabular-nums">
        <thead className="border-y bg-secondary text-xs"><tr>{["course", "coverage", "mean", "baseline", "paired", "retry"].map((key) => <th key={key} className="h-10 px-3 font-medium">{t(key)}</th>)}</tr></thead>
        <tbody>{preview.rows.map((row) => <tr className="border-b [&>td]:px-3 [&>td]:py-3" key={row.course}>
          <td>{row.course}{row.ongoing && ` · ${t("active")}`}</td>
          {row.available ? <><td>{row.completed} / {row.eligible}</td><td>{row.mean ?? "—"}</td>
            <td>{row.before == null ? (preview.baseline ? t("missing") : "—") : `${row.before} (${row.beforeN})`}</td>
            <td>{row.pairs}</td><td>{row.pairs ? `${row.first} → ${row.second}` : "—"}</td></> : <td colSpan={5}>{t("unavailable")}</td>}
        </tr>)}</tbody>
      </table></div>
      {preview.records > 0 ? <div className="flex flex-wrap gap-3">
        {formats.map((format) => <Button type="button" key={format} variant="outline" disabled={disabled || !!pending} onClick={() => void run(format)}>
          {pending === format ? <Spinner /> : <Download aria-hidden className="size-4" strokeWidth={1.5} />}{t(format)} · {format === "data" ? "Excel" : "Word"}
        </Button>)}
      </div> : <p role="status">{t("noData")}</p>}
    </div>}
  </section>;
}
