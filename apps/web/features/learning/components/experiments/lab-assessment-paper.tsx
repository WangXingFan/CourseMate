"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Fragment, type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import type { LabPaperResponse, LabResultResponse } from "@/shared/api/lab-assessments";
import { QuestionContent } from "@/shared/components/question-content";
import { createSecureUUID } from "@/shared/lib/secure-id";
import { labPaperAnswers, LAPLACE_CHECKPOINT_TASKS } from "@/features/learning/model/lab-paper-answers";
import { responseSetupFromPoints } from "@/features/learning/model/virtual-lab-response-diagnosis";
import { operations } from "@/features/learning/model/lab-operations";
import { ResponseComparisonPlot } from "./response-comparison-plot";
import { EcgObservationPlot } from "./ecg-observation-plot";
import { BlackBoxObservationPlot } from "./black-box-observation-plot";

const FirstOrderAssessmentPlot = dynamic(() => import("./first-order-assessment-plot").then((module) => module.FirstOrderAssessmentPlot), { ssr: false, loading: () => <Spinner /> });
const LabOperation = dynamic(() => import("./lab-operation").then((module) => module.LabOperation), { ssr: false, loading: () => <Spinner /> });
const PulseAssessmentPlot = dynamic(() => import("./pulse-assessment-plot").then((module) => module.PulseAssessmentPlot), { ssr: false, loading: () => <Spinner /> });

function firstOrderReading(paper: LabPaperResponse) {
  const id = paper.fields[0]?.id;
  return paper.taskId === "L3-2" && paper.reference.length > 0 && (id === "y1" || id === "t90") ? id : null;
}

function pulseReading(paper: LabPaperResponse) {
  const id = paper.fields[0]?.id;
  return paper.taskId === "L3-4" && paper.reference.length > 0 && paper.referenceTarget != null && ["lower", "grid", "peak", "previous"].includes(id) ? id : null;
}

function diagnosisSetup(paper: LabPaperResponse) {
  return paper.taskId === "L1-3" && paper.fields.some((field) => field.id === "test") ? responseSetupFromPoints(paper.reference) : null;
}

export function LabAssessmentPaper({ paper, onObservationView }: { paper: LabPaperResponse; onObservationView?: (id: string) => void }) {
  const t = useTranslations("learning.assessment");
  const points = paper.reference;
  const reading = firstOrderReading(paper);
  const pulse = pulseReading(paper);
  const setup = paper.taskId === "L1-3" ? responseSetupFromPoints(paper.reference) : null;
  const minX = Math.min(...points.map((p) => p.x)), maxX = Math.max(...points.map((p) => p.x));
  const maxY = Math.max(1, ...points.map((p) => p.y));
  const x = (v: number) => 50 + (v - minX) / (maxX - minX || 1) * 500;
  const y = (v: number) => 170 - v / maxY * 120;
  return <div className="space-y-4">
    <QuestionContent className="text-base leading-8" content={paper.prompt} />
    {paper.formula && <QuestionContent className="border-l-2 border-seal pl-4 text-sm leading-7 break-words" content={paper.formula} />}
    {!!paper.observations?.length && <BlackBoxObservationPlot observations={paper.observations} onView={onObservationView} />}
    {reading && <FirstOrderAssessmentPlot key={reading} points={points} findTime={reading === "t90"} />}
    {pulse && paper.referenceTarget != null && <PulseAssessmentPlot key={pulse} points={points} target={paper.referenceTarget} field={pulse} />}
    {paper.taskId === "L1-4" && paper.fields.some((field) => field.id === "ecgPlan") ? <EcgObservationPlot station="shape" widthMs={20} compare /> : setup ? <ResponseComparisonPlot setup={setup} /> : !reading && !pulse && points.length > 0 && <figure className="max-w-2xl border-b border-border pb-3">
      <figcaption className="text-sm text-muted-foreground">{t("reference")}</figcaption>
      <svg viewBox="0 0 600 210" role="img" aria-label={t("reference")} className="w-full">
        <path d="M40 20V170H565" fill="none" stroke="currentColor" opacity=".45" />
        <polyline points={points.map((p) => `${x(p.x)},${y(p.y)}`).join(" ")} fill="none" stroke="var(--chart-1)" strokeWidth="2.25" />
        {[...new Set(points.map((p) => p.x))].map((v) => <text key={v} x={x(v)} y="192" textAnchor="middle" fill="currentColor" fontSize="14">{v}</text>)}
        <text x="12" y="52" fill="currentColor" fontSize="14">{maxY}</text><text x="567" y="192" fill="currentColor" fontSize="14">t/s</text>
      </svg>
    </figure>}
  </div>;
}

export function LabAssessmentResult({ paper, result, showScores = false, conditionsOnly = false, referenceOnly = false }: { paper: LabPaperResponse; result: LabResultResponse; showScores?: boolean; conditionsOnly?: boolean; referenceOnly?: boolean }) {
  const g = useTranslations("learning.goals");
  const t = useTranslations("learning.assessment");
  return <div className="divide-y divide-border">
    {result.fields.map((item) => { const field = paper.fields.find((f) => f.id === item.id); const label = (value: string) => field?.options.find((o) => o.id === value)?.label ?? value;
      return <details key={item.id} open={!item.correct} className="py-3">
        <summary className="cursor-pointer text-sm leading-7">{field?.label} {showScores && !conditionsOnly && item.maximum != null && item.points != null && <span className="font-mono">{referenceOnly ? t("points", { value: Number(item.maximum.toFixed(2)) }) : `${Number(item.points.toFixed(2))}/${Number(item.maximum.toFixed(2))}`}</span>}{!referenceOnly && <> · {t(item.correct ? "correct" : "incorrect")}</>}</summary>
        {field?.alignment?.pointId && <a className="text-sm text-primary hover:underline" href={field.alignment.href}>{field.alignment.title} · {g(field.alignment.goal)}</a>}
        {!referenceOnly && <QuestionContent className="mt-2 text-sm text-muted-foreground" content={`${t("yourAnswer")}${label(item.submitted) || t("blank")}`} />}
        {item.expected && <QuestionContent className="mt-2 text-sm" content={`${t("referenceAnswer")}${label(item.expected)} ${field?.unit ?? ""}`} />}
        {item.explanation && <QuestionContent className="mt-2 text-sm leading-7" content={item.explanation} />}
      </details>;
    })}
  </div>;
}

export function LabAssessmentForm({ paper, initial, draftKey, legacyDraftKey, pending, disabled, showScores = false, checkpoint = false, perField = false, practice = false, confirmBlankSubmission = true, submitLabel, onSubmit, renderWorkbench }: {
  paper: LabPaperResponse; initial: Record<string, string>; draftKey: string; legacyDraftKey?: string; pending: boolean; disabled: boolean; showScores?: boolean; checkpoint?: boolean; perField?: boolean; practice?: boolean; confirmBlankSubmission?: boolean; submitLabel?: string;
  onSubmit: (answers: Record<string, string>, requestID: string, confirmBlank: boolean) => Promise<void>;
  renderWorkbench?: (answers: Record<string, string>) => ReactNode;
}) {
  const t = useTranslations("learning.assessment");
  const g = useTranslations("learning.goals");
  const d = useTranslations("learning.virtualLab.responseDiagnosis");
  const e = useTranslations("learning.virtualLab.ecg");
  const b = useTranslations("learning.virtualLab.blackBox");
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const recorded = labPaperAnswers(paper.fields, initial);
    if (checkpoint && disabled) return recorded;
    try {
      const draft = sessionStorage.getItem(draftKey);
      if (draft) return { ...recorded, ...labPaperAnswers(paper.fields, JSON.parse(draft)) };
      const legacyDraft = legacyDraftKey ? sessionStorage.getItem(legacyDraftKey) : null;
      return legacyDraft ? { ...labPaperAnswers(paper.fields, JSON.parse(legacyDraft)), ...recorded } : recorded;
    } catch { return recorded; }
  });
  const [requestID, setRequestID] = useState(createSecureUUID);
  const [confirm, setConfirm] = useState(false);
  const operationID = checkpoint ? paper.fields.find((field) => operations[field.id])?.id : undefined;
  const [observed, setObserved] = useState(false);
  const needsObservation = operationID && !observed;
  const blackBoxProbes = checkpoint ? paper.observations ?? [] : [];
  const [blackBoxSeen, setBlackBoxSeen] = useState([blackBoxProbes[0]?.id]);
  const blackBoxReady = blackBoxProbes.every((probe) => blackBoxSeen.includes(probe.id));
  const setup = diagnosisSetup(paper), operation = checkpoint && setup !== null;
  const ecgMode = checkpoint && paper.taskId === "L1-4" ? paper.fields.some((field) => field.id === "ecgNoise") ? "noise" : paper.fields.some((field) => field.id === "ecgTiming") ? "timing" : null : null;
  const ecgWidths = ecgMode === "noise" ? [10, 20] : [20, 80];
  const [ecgWidth, setEcgWidth] = useState(ecgWidths[0]);
  const [ecgSeen, setEcgSeen] = useState([ecgWidths[0]]);
  const [ecgTime, setEcgTime] = useState(400);
  const ecgReady = ecgWidths.every((width) => ecgSeen.includes(width)) && (ecgMode !== "timing" || ecgTime !== 400);
  const [tested, setTested] = useState(operation && disabled ? initial.test ?? "" : "");
  const hasRun = !!tested && tested === answers.test;
  const missingAnswers = perField
    ? !paper.fields.some((field) => answers[field.id]?.trim())
    : (blackBoxProbes.length > 0 || !!operationID || ecgMode !== null) && paper.fields.some((field) => !answers[field.id]?.trim()) || operation && !answers.observation;
  const canSubmit = !pending && !disabled && !needsObservation && blackBoxReady && !missingAnswers && (!ecgMode || ecgReady) && (!operation || hasRun);
  const change = (id: string, value: string) => {
    const next = { ...answers, [id]: value };
    if (operation && id === "test") { setTested(""); next.observation = ""; }
    setAnswers(next); setRequestID(createSecureUUID());
    try { sessionStorage.setItem(draftKey, JSON.stringify(next)); } catch { /* The form remains usable if browser storage is full. */ }
  };
  const submit = (confirmBlank: boolean) => onSubmit(labPaperAnswers(paper.fields, answers), requestID, confirmBlank);
  const laplace = LAPLACE_CHECKPOINT_TASKS.includes(paper.taskId);
  const numberHint = !laplace ? "numberHint" : checkpoint ? "laplace.numberHint" : `laplace.${paper.taskId}.formal`;
  const fields = checkpoint && paper.taskId === "L3-3"
    ? paper.fields.map((field) => field.id === "zero" && field.unit === "Hz" ? { ...field, label: t("laplace.L3-3.zeroFrequency") } : field)
    : paper.fields;
  return <>
    <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (!canSubmit) return; if (confirmBlankSubmission && !checkpoint && paper.fields.some((f) => !answers[f.id]?.trim())) setConfirm(true); else void submit(checkpoint); }}>
      <LabAssessmentPaper paper={paper} onObservationView={(id) => setBlackBoxSeen((seen) => seen.includes(id) ? seen : [...seen, id])} />
      {!blackBoxReady && !disabled && <p className="text-base leading-7">{b("compareFirst")}</p>}
      {ecgMode && <div className="space-y-5" data-ecg-operation={ecgMode}><div className="flex flex-wrap gap-3">{ecgWidths.map((width) => <Button key={width} type="button" variant={width === ecgWidth ? "default" : "outline"} aria-pressed={width === ecgWidth} data-ecg-width={width} onClick={() => { setEcgWidth(width); setEcgSeen((seen) => seen.includes(width) ? seen : [...seen, width]); }}>{width} ms</Button>)}</div><EcgObservationPlot station={ecgMode} widthMs={ecgWidth} timeMs={ecgTime} onTime={setEcgTime} />{!ecgReady && !disabled && <p className="text-base leading-7">{e(ecgMode === "timing" ? "moveFirst" : "compareFirst")}</p>}</div>}
      {renderWorkbench?.(answers)}
      {!firstOrderReading(paper) && !pulseReading(paper) && fields.some((field) => field.kind !== "choice") && <p className={laplace ? "text-sm leading-6" : "text-sm text-muted-foreground"}>{t(numberHint)}</p>}
      <div className={laplace && checkpoint ? "grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3" : "space-y-5"}>
        {fields.map((f) => <Fragment key={f.id}>
          {operationID === f.id && !disabled && <div className="col-span-full min-w-0">
            <LabOperation id={operationID} onReady={() => setObserved(true)} />
          </div>}
          <div className="min-w-0"><label htmlFor={`${draftKey}:${f.id}`} className="block text-sm leading-7">
          {f.alignment?.pointId && <span className="mb-1 block text-xs text-muted-foreground">{f.alignment.title} · {g(f.alignment.goal)}</span>}
          <span className="mb-2 block">{f.label}{f.unit ? ` (${f.unit})` : ""}{showScores && !checkpoint && f.points != null && <span className="ml-2 font-mono text-muted-foreground">{t("points", { value: f.points })}</span>}</span>
          {f.kind === "choice" ? <select id={`${draftKey}:${f.id}`} aria-label={f.label} value={answers[f.id] ?? ""} onChange={(e) => change(f.id, e.target.value)} disabled={disabled || pending || !blackBoxReady || ecgMode !== null && !ecgReady || operation && f.id === "observation" && !hasRun} className="min-h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">{t("choose")}</option>{f.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select> : <Input id={`${draftKey}:${f.id}`} aria-label={f.label} value={answers[f.id] ?? ""} onChange={(e) => change(f.id, e.target.value)} disabled={disabled || pending || !blackBoxReady} autoComplete="off" />}
        </label>{operation && f.id === "test" && <div className="mt-4 space-y-4"><Button type="button" variant="outline" data-response-test-run disabled={!answers.test || pending || disabled} onClick={() => setTested(answers.test)}>{d("runTest")}</Button>{hasRun && <div className="space-y-3" data-response-operation-result><p className="text-base leading-7">{paper.fields.find((field) => field.id === "test")?.options.find((option) => option.id === tested)?.label}</p><ResponseComparisonPlot setup={setup} test={tested} /></div>}</div>}</div>
        </Fragment>)}
      </div>
      {needsObservation && !disabled && <p role="status" className="text-sm">{t("operations.finish")}</p>}
      <Button type="submit" disabled={!canSubmit}>{pending ? t("saving") : submitLabel ?? t(checkpoint ? "check" : "submit")}</Button>
    </form>
    <AlertDialog open={confirm} onOpenChange={setConfirm}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("blankTitle")}</AlertDialogTitle><AlertDialogDescription>{t(practice ? "practiceBlankDescription" : "blankDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("back")}</AlertDialogCancel><AlertDialogAction onClick={() => { setConfirm(false); void submit(true); }}>{t("confirmSubmit")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
