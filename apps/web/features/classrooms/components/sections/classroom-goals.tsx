"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoalAttainment, goals, type GoalWeights } from "@/features/learning";
import type { ClassroomMasteryData } from "@/shared/api/learning-mastery";
import type { useClassroomMastery } from "../../hooks/use-classroom-mastery";
import { cn } from "@/lib/utils";

type Model = ReturnType<typeof useClassroomMastery>;

function WeightsEditor({ model, weights }: { model: Model; weights: GoalWeights }) {
  const t = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const [values, setValues] = useState({ knowledge: String(weights.knowledge), skill: String(weights.skill), quality: String(weights.quality) });
  const total = goals.reduce((sum, key) => sum + Number(values[key]), 0);
  const valid = total === 100 && goals.every((key) => values[key] !== "" && Number.isInteger(Number(values[key])) && Number(values[key]) >= 0);
  const changed = goals.some((key) => weights[key] !== Number(values[key]));
  return <form className="space-y-3" onSubmit={(event) => {
    event.preventDefault();
    if (valid && changed && !model.saving) void model.saveWeights({
      knowledge: Number(values.knowledge), skill: Number(values.skill), quality: Number(values.quality), version: weights.version,
    });
  }}>
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-display text-xl">{t("weights")}</h3>
      <span className={cn("font-mono text-sm", !valid && "text-destructive")}>{t("total", { value: total })}</span>
    </div>
    <fieldset disabled={model.saving} className="flex min-w-0 flex-wrap items-end gap-3">
      {goals.map((goal) => <label key={goal} className="grid min-w-24 flex-1 gap-2 text-sm">
        {g(goal)}
        <span className="flex items-center gap-2"><Input className="font-mono" type="number" min={0} max={100} step={1} required
          value={values[goal]} onChange={(e) => setValues({ ...values, [goal]: e.target.value })} />%</span>
      </label>)}
      <Button type="button" variant="outline" onClick={() => setValues({ knowledge: "30", skill: "50", quality: "20" })}>{t("restore")}</Button>
      <Button type="submit" disabled={!valid || !changed}>{t(model.saving ? "saving" : "save")}</Button>
    </fieldset>
    {!valid && <p role="status" className="text-sm text-destructive">{t("invalid")}</p>}
    {model.saveError ? <p role="alert" className="text-sm text-destructive">{model.saveError}</p>
      : !changed && weights.version > 0 && weights.version === model.savedVersion && <p role="status" className="text-sm text-success">{t("saved")}</p>}
  </form>;
}

export function ClassroomGoals({ model, report }: { model: Model; report: ClassroomMasteryData }) {
  const t = useTranslations("learning.attainment");
  const m = useTranslations("learning.mastery");
  const concepts = report.concepts.map((item) => item.concept);
  const [open, setOpen] = useState(false);
  return <>
    {report.canEditWeights && <WeightsEditor key={report.weights.version} model={model} weights={report.weights} />}
    <GoalAttainment classroom attainment={report.attainment} weights={report.weights} concepts={concepts} goalEvidence={report.students.flatMap((item) => item.goalEvidence)} />
    {!!report.students.length && <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-display text-xl">{t("heatmap")}</summary>
      {open && <div className="mt-4 max-h-96 overflow-auto">
        <table className="text-xs whitespace-nowrap">
          <thead className="sticky top-0 z-10 bg-background"><tr>
            <th className="sticky left-0 bg-background p-2 text-left">{t("name")}</th>
            {concepts.map((point) => <th key={point.id} title={point.title} className="p-2 font-normal">{point.id.slice(6)}</th>)}
          </tr></thead>
          <tbody>{report.students.map((student) => <tr key={student.id}>
            <th className="sticky left-0 bg-background p-2 text-left font-normal">
              <button className="text-primary hover:underline" type="button" onClick={() => model.selectStudent(student.id)}>{student.name || student.username}</button>
            </th>
            {student.statuses.map((status, i) => <td key={concepts[i].id} title={concepts[i].title} className={cn("border border-background px-2 text-center",
              status === "weak" ? "bg-warning/25" : status === "secure" ? "bg-success/20" : status === "developing" ? "bg-primary/15" : "bg-muted text-muted-foreground")}>{m(`status.${status}`)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>}
    </details>}
  </>;
}
