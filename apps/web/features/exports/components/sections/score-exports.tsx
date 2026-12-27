import type { ReactNode } from "react";
import { Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXPORT_ITEMS, type ExportKind, type useExportCenter } from "../../hooks/use-export-center";
import { GradeAdjustmentDialog } from "@/shared/components/grade-adjustment-dialog";
import { GradeRecords } from "./grade-records";

type Props = {
  model: ReturnType<typeof useExportCenter>;
  downloadButton: (kind: ExportKind, invalid?: boolean) => ReactNode;
};

function ScoreScope({ model: m, summary = false }: { model: Props["model"]; summary?: boolean }) {
  const t = useTranslations("classrooms.exports");
  const aiT = useTranslations("classrooms.aiActivity");
  return <div className="space-y-6">
    {(!summary || m.selected.performance) && <div className="space-y-3">
      <label className="grid gap-2 text-sm"><span>{t("performanceSource")}</span><select className="h-9 w-full rounded-md border border-input bg-background px-3" value={m.performanceRecordID} disabled={m.loading || !m.classroom || !!m.pending || m.recordsLoading || m.profile.saving} onChange={(event) => m.setPerformanceRecordID(event.target.value)}>
        <option value="">{t("performanceLive")}</option>{m.records.map((record) => <option key={record.id} value={record.id}>{record.title}</option>)}
      </select></label>
      {m.recordsError && <p role="alert" className="text-sm text-destructive">{m.recordsError}</p>}
    </div>}
    {(!summary || m.selected.ai_activity) && <fieldset className="space-y-4 border-t border-border pt-5">
      <legend className="pr-3 font-display text-xl">{t("aiActivityRange")}</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-2 text-sm"><span>{aiT("startDate")}</span><Input type="date" value={m.aiActivityStartDate} max={m.aiActivityEndDate || m.today} disabled={!!m.pending} onChange={(e) => m.setAIActivityStartDate(e.target.value)} /></label>
        <label className="grid min-w-0 gap-2 text-sm"><span>{aiT("endDate")}</span><Input type="date" value={m.aiActivityEndDate} min={m.aiActivityStartDate} max={m.today} disabled={!!m.pending} onChange={(e) => m.setAIActivityEndDate(e.target.value)} /></label>
      </div>
      {!m.validAIDates && <p role="alert" className="text-sm text-destructive">{aiT("invalidDates")}</p>}
    </fieldset>}
  </div>;
}

function OngoingChoice({ model: m }: { model: Props["model"] }) {
  const t = useTranslations("classrooms.exports");
  return <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={m.includeOngoing} disabled={!!m.pending} onChange={(event) => m.setIncludeOngoing(event.target.checked)} />{t("includeOngoing")}</label>;
}

export function ScoreExports({ model: m, downloadButton }: Props) {
  const t = useTranslations("classrooms.exports");
  return <>
    <section aria-labelledby="export-scores">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5"><h2 id="export-scores" className="font-display text-2xl font-normal">{t("scores")}</h2><OngoingChoice model={m} /></div>
      <div className="divide-y divide-border">{EXPORT_ITEMS.map((key, index) => <div key={key} className="flex flex-wrap items-center justify-between gap-4 py-5">
        <div className="flex items-center gap-4"><span className="font-mono text-sm text-muted-foreground">0{index + 1}</span><h3 className="font-display text-xl font-normal">{t(`items.${key}`)}</h3></div>{downloadButton(key)}
      </div>)}</div>
    </section>
    <ScoreScope model={m} />
  </>;
}

export function SummaryExport({ accessToken, model: m, disabled, downloadButton }: Props & { accessToken: string; disabled: boolean }) {
  const t = useTranslations("classrooms.exports");
  const adjustT = useTranslations("classrooms.adjustGrades");
  return <>
    <section aria-labelledby="export-summary" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 id="export-summary" className="font-display text-2xl font-normal">{t("items.summary")}</h2><span className={`font-mono text-lg ${m.validWeights ? "text-foreground" : "text-destructive"}`}>{t("weightTotal", { value: Number.isFinite(m.total) ? m.total : 0 })}</span></div>
      <OngoingChoice model={m} />
      <div className="divide-y divide-border">{EXPORT_ITEMS.map((key) => <div key={key} className="flex items-center justify-between gap-4 py-3">
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={m.selected[key]} disabled={!!m.pending} onChange={(event) => m.setSelected((current) => ({ ...current, [key]: event.target.checked }))} />{t(`items.${key}`)}</label>
        <label className="flex items-center gap-2"><span className="sr-only">{t("weight", { name: t(`items.${key}`) })}</span><Input className="w-24 font-mono" type="number" min="0.01" max="100" step="0.01" value={m.weights[key]} disabled={!m.selected[key] || !!m.pending} onChange={(event) => m.setWeights((current) => ({ ...current, [key]: event.target.value }))} /><span aria-hidden className="text-sm">%</span></label>
      </div>)}</div>
      <ScoreScope model={m} summary />
      <div className="flex flex-wrap items-center justify-between gap-4"><p className="text-sm">{t("attendanceFormula")}</p>{downloadButton("summary", !m.validWeights)}</div>
      {!m.validWeights && <p role="status" className="text-sm text-destructive">{t("invalidWeights")}</p>}
    </section>
    <div className="flex flex-wrap items-center gap-3">
      <GradeAdjustmentDialog target="final" pending={!!m.pending || !m.classroomID || m.adjustments.length >= 12} onSave={(change) => { m.setAdjustments([...m.adjustments, change]); return true; }} />
      {m.adjustments.length > 0 && <>
        <span className="font-mono text-sm">{m.adjustments.map(({ factor, delta }) => factor ? `×${factor}` : Number(delta) > 0 ? `+${delta}` : String(delta)).join(" → ")}</span>
        <Button type="button" variant="ghost" disabled={!!m.pending} onClick={() => m.setAdjustments(m.adjustments.slice(0, -1))}><Undo2 aria-hidden className="size-4" />{adjustT("undo")}</Button>
      </>}
    </div>
    <GradeRecords accessToken={accessToken} classroomID={m.classroomID} options={m.summaryOptions} disabled={disabled || !m.profile.ready || !m.validWeights || (m.selected.ai_activity && !m.validAIDates) || (m.selected.performance && (m.recordsLoading || !!m.recordsError))} />
  </>;
}
