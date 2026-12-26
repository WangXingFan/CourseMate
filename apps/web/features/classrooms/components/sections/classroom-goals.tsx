"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GoalAttainment, goals, type Goal, type GoalWeights } from "@/features/learning";
import { GoalFollowup } from "./goal-followup";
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

export function ClassroomGoals({ accessToken, model, report }: { accessToken: string; model: Model; report: ClassroomMasteryData }) {
  const t = useTranslations("learning.attainment");
  const m = useTranslations("learning.mastery");
  const concepts = report.concepts.map((item) => item.concept);
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<{ pointID: string; goal: Goal }>({ pointID: "", goal: "skill" });
  const panel = useRef<HTMLDivElement>(null);
  const selectGoal = (pointID: string, goal: Goal) => {
    setSelection({ pointID, goal });
    panel.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  };
  const point = concepts.find((item) => item.id === selection.pointID);
  return <>
    {report.canEditWeights && <WeightsEditor key={report.weights.version} model={model} weights={report.weights} />}
    <GoalAttainment classroom attainment={report.attainment} weights={report.weights} concepts={concepts} goalEvidence={report.students.flatMap((item) => item.goalEvidence)}
      onSelectGoal={report.students.length ? selectGoal : undefined} />
    {!!report.students.length && <div ref={panel} tabIndex={-1} className="min-w-0 scroll-mt-4 space-y-4 outline-none" data-goal-followup>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-xl font-normal">{t("followup.title")}</h3>
        <select className="h-9 min-w-0 max-w-full rounded-md border border-input bg-background px-3 text-sm sm:max-w-md" aria-label={t("followup.choose")}
          value={selection.pointID} onChange={(e) => setSelection({ ...selection, pointID: e.target.value })}>
          <option value="">{t("followup.choose")}</option>
          {concepts.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </div>
      {point && <GoalFollowup key={`${point.id}:${selection.goal}`} report={report} period={model.period} accessToken={accessToken} point={point} goal={selection.goal}
        onGoal={(goal) => setSelection({ pointID: point.id, goal })} />}
    </div>}
    {!!report.students.length && <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-display text-xl">{t("heatmap")}</summary>
      {open && <div className="mt-4 max-h-96 overflow-auto">
        <table className="text-xs whitespace-nowrap">
          <thead className="sticky top-0 z-10 bg-background"><tr>
            <th className="sticky left-0 bg-background p-2 text-left">{t("name")}</th>
            {concepts.map((point) => <th key={point.id} scope="col" title={point.title} className="px-2 font-normal">
              <button type="button" className="min-h-9 min-w-9 text-primary hover:underline" aria-label={`${point.title} · ${t("followup.title")}`}
                onClick={() => selectGoal(point.id, selection.goal)}>{point.id.slice(6)}</button>
            </th>)}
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
