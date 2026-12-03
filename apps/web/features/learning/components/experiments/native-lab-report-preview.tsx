"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SpinnerLabel } from "@/components/ui/spinner";
import { useLearningLabReport } from "@/features/learning/hooks/use-learning-lab-report";
import { labReportCharts } from "@/features/learning/model/virtual-lab-report";
import type { LabReportOptions } from "@/features/learning/types/lab-report";
import type { VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import type { LabReportSnapshot } from "@/shared/api/lab-reports";
import { NativeLabReport, NativeLabReportContent } from "./native-lab-report";

export function NativeLabReportPreview({ engine, courseID, options, onClose, classroomID }: {
  engine: VirtualLabEngine; courseID: string; options: LabReportOptions; onClose: () => void; classroomID?: string;
}) {
  const t = useTranslations("learning.virtualLab.report.review");
  const locale = useLocale();
  const model = useLearningLabReport(courseID, classroomID);
  const [content, setContent] = useState<HTMLDivElement | null>(null);
  const snapshot = useRef<LabReportSnapshot | null>(null);
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!content || model.gradeLoading || model.gradeError) return;
    if (courseID !== "L1" && courseID !== "L2" && courseID !== "L3") return;
    if (locale !== "zh-CN" && locale !== "en-US") return;
    snapshot.current ??= { courseId: courseID, locale, options, document: JSON.stringify(engine.records.data),
      content: content.textContent ?? "", charts: JSON.stringify(labReportCharts(engine, courseID, options.appendix)),
      images: [...content.querySelectorAll<HTMLImageElement>('img[src^="data:image/png;base64,"]')].map((img) => img.src.slice("data:image/png;base64,".length)) };
    void model.generate(snapshot.current);
  }, [content, courseID, engine, locale, options, model.generate, model.gradeLoading, model.gradeError]);
  const failure = model.error || model.gradeError || (model.report?.failure ? t(`errors.${model.report.failure}`) : "");
  return <>
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent className="flex max-h-[92vh] flex-col sm:max-w-5xl" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{t("preview")}</DialogTitle></DialogHeader>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div role="status" className="text-sm">{model.pending ? <SpinnerLabel>{t("generating")}</SpinnerLabel> : model.report?.comment ? t(model.report.teacherEdited ? "teacher" : "ai") : t("noComment")}</div>
        <div className="flex flex-wrap gap-2"><Button variant="ghost" onClick={onClose}>{t("close")}</Button>{failure && model.student && <Button variant="outline" disabled={model.pending || model.gradeLoading} onClick={() => { if (model.gradeError) model.refreshGrade(); else if (snapshot.current) void model.generate(snapshot.current); }}>{t("retry")}</Button>}<Button disabled={model.pending || model.gradeLoading || !!model.gradeError} onClick={() => setPrinting(true)}>{t(model.report?.comment ? "print" : "printWithout")}</Button></div>
      </div>
      {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
      <div className="min-h-0 overflow-y-auto" data-report-preview ref={setContent}><NativeLabReportContent engine={engine} courseID={courseID} options={options} grade={model.grade} submittedTasks={model.submittedTasks} comment={model.report?.comment} teacherEdited={model.report?.teacherEdited} /></div>
    </DialogContent></Dialog>
    {printing && <NativeLabReport engine={engine} courseID={courseID} options={options} grade={model.grade} submittedTasks={model.submittedTasks} comment={model.report?.comment} teacherEdited={model.report?.teacherEdited} onClose={() => setPrinting(false)} />}
  </>;
}
