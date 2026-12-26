"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { goals, percent, studentsByGoal, type Goal } from "@/features/learning";
import type { ClassroomMasteryData, MasteryConcept, MasteryPeriod } from "@/shared/api/learning-mastery";
import type { GoalDraft } from "../../hooks/use-classroom-remediation";
import { RemediationDialog } from "../shared/remediation-dialog";

const filters = ["weak", "missing", "unassessed"] as const;
type Filter = typeof filters[number];

export function GoalFollowup({ report, period, accessToken, point, goal, onGoal }: {
  period: MasteryPeriod;
  report: ClassroomMasteryData; accessToken: string; point: MasteryConcept; goal: Goal; onGoal: (goal: Goal) => void;
}) {
  const t = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const locale = useLocale();
  const groups = studentsByGoal(report.students, point.id, goal);
  const [filter, setFilter] = useState<Filter>(() => filters.find((key) => groups[key].length) ?? "weak");
  const [draft, setDraft] = useState<GoalDraft>();
  const rows = groups[filter];
  const action = t(`followup.action.${filter}`);
  function prepareDraft() {
    setDraft({
      title: `${point.title} · ${g(goal)} · ${action}`,
      goal,
      period,
      answered: rows.flatMap(({ evidence }) => evidence.filter((item) => !item.missing).map((item) => item.questionId)),
    });
  }

  return <>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <div role="group" aria-label={t("followup.objective")} className="flex flex-wrap gap-1">
        {goals.map((key) => <button key={key} type="button" aria-pressed={goal === key} onClick={() => onGoal(key)}
          className="min-h-9 rounded-md px-3 text-sm hover:bg-muted aria-pressed:bg-accent aria-pressed:text-primary">{g(key)}</button>)}
      </div>
      {report.canEditWeights && <Button type="button" disabled={!rows.length} onClick={prepareDraft}>{action}</Button>}
    </div>
    <div role="group" aria-label={t("followup.status")} className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {filters.map((key) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}
        className="min-h-9 border-b-2 border-transparent px-1 text-sm hover:text-primary aria-pressed:border-primary aria-pressed:text-primary">
        {t(`followup.${key}`)} <span className="ml-1 font-mono">{groups[key].length}</span>
      </button>)}
    </div>
    <div key={filter} className="max-h-96 divide-y divide-border overflow-y-auto border-y border-border" data-goal-students>
      {!rows.length && <p role="status" className="py-4 text-sm">{t("followup.empty")}</p>}
      {rows.map(({ student, evidence, missing, earned, possible, submittedRate }) => {
        const name = <span className="inline-flex flex-wrap items-baseline gap-x-3">
          <span className="font-display text-lg">{student.name || student.username}</span>
          {student.name && <span className="font-mono text-sm text-muted-foreground">{student.username}</span>}
        </span>;
        if (!evidence.length) return <div key={student.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          {name}<span className="text-sm">{t("followup.noEvidence")}</span>
        </div>;
        return <details key={student.id} className="py-3">
          <summary className="cursor-pointer text-primary">
            <span className="inline-flex w-[calc(100%-1.5rem)] flex-wrap items-center justify-between gap-2 align-middle text-sm text-foreground">
              {name}
              <span className="flex flex-wrap gap-x-4 tabular-nums">
                {missing > 0 && <span>{t("followup.missingCount", { count: missing })}</span>}
                {possible > 0 && <span>{t("followup.submitted")} {Number(earned.toFixed(2))} / {Number(possible.toFixed(2))} · {percent(submittedRate)}</span>}
              </span>
            </span>
          </summary>
          <ol className="mt-3 space-y-3 border-l-2 border-primary pl-4 text-sm leading-6">
            {evidence.map((item) => <li key={`${item.stage}:${item.questionId}`}>
              <div className="flex flex-wrap gap-x-4">
                <time dateTime={item.at}>{new Date(item.at).toLocaleDateString(locale)}</time>
                <span>{t(item.stage)}</span>
                <span className="font-mono">{item.missing ? t("missing") : Number(item.earned.toFixed(2))} / {Number(item.possible.toFixed(2))}</span>
              </div>
              <p className="break-words">{item.label}</p>
            </li>)}
          </ol>
        </details>;
      })}
    </div>
    {draft && <RemediationDialog accessToken={accessToken} classroomID={report.classroomId} concept={point} draft={draft}
      students={rows.map(({ student }) => ({ id: student.id, name: student.name || student.username, weakConceptIds: student.weakConceptIds }))}
      onClose={() => setDraft(undefined)} />}
  </>;
}
