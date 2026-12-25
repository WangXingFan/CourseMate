"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { ClassroomDTO } from "@/shared/api/classroom-types";
import { reportKinds, useExportGoalReports } from "../../hooks/use-export-goal-reports";

export function GoalReports({ accessToken, classroom, disabled }: { accessToken: string; classroom: ClassroomDTO; disabled: boolean }) {
  const model = useExportGoalReports(accessToken, classroom);
  const t = useTranslations("learning.attainment");
  return <section className="space-y-4 border-t border-border pt-7 text-sm">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl">{t("title")}</h2>
      <select className="h-9 rounded-md border border-input bg-background px-3" aria-label={t("name")} value={model.studentID}
        disabled={disabled || model.progress != null} onChange={(e) => model.setStudentID(e.target.value)}>
        <option value="">{t("all")}</option>
        {model.students.map((item) => <option key={item.id} value={item.id}>{item.displayName} · {item.username}</option>)}
      </select>
    </header>
    <p className="leading-6 text-muted-foreground">{t("exportHint")}</p>
    <div className="flex flex-wrap gap-2">
      {reportKinds.map((kind) => <Button key={kind} variant="outline" disabled={disabled || model.progress != null}
        onClick={() => void model.download(kind)}><Download className="size-4" strokeWidth={1.6} aria-hidden />{t(kind)}</Button>)}
    </div>
    {model.progress != null && <div role="status" className="space-y-2">{t("exporting", { value: model.progress })}<progress className="block w-full accent-primary" max="100" value={model.progress} /></div>}
    {model.done && <p role="status">{t("exported")}</p>}
    {model.error && <p role="alert" className="text-destructive">{model.error}</p>}
  </section>;
}
