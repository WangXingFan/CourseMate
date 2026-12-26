"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { LearningMasteryData, MasteryConcept } from "@/shared/api/learning-mastery";
import { goals, grade, groupGoals, percent, percentage, type Goal } from "../model/goal-scores";

type Props = Pick<LearningMasteryData, "attainment" | "weights" | "goalEvidence"> & {
  concepts: MasteryConcept[];
  classroom?: boolean;
  onSelectGoal?: (pointID: string, goal: Goal) => void;
};

export function GoalAttainment({ attainment, weights, goalEvidence, concepts, classroom, onSelectGoal }: Props) {
  const t = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const locale = useLocale();
  const [group, setGroup] = useState("stage");
  const groups = groupGoals(group, concepts, goalEvidence, weights);
  const links = new Map(concepts.map((item) => [item.id, item.reviewHref]));
  const overall = attainment.overall;
  return <section className="min-w-0 space-y-5 border-y border-border py-6">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-display text-xl">{t("title")}</h3>
      <span className="text-sm text-muted-foreground">{t("covered", { count: attainment.covered, total: attainment.total })}</span>
    </header>
    <dl className="grid grid-cols-2 gap-5 text-sm lg:grid-cols-4">
      <div className="border-l-2 border-primary pl-3">
        <dt>{t("overall")}</dt>
        <dd className="mt-2 font-display text-2xl text-primary tabular-nums">{percent(overall, t("pending"))}</dd>
        {overall != null && <dd className="mt-1 text-muted-foreground">{t(grade(overall))}</dd>}
      </div>
      {goals.map((goal, i) => {
        const score = attainment.scores[i];
        const value = percentage(score);
        return <div key={goal}>
          <dt>{g(goal)} · {weights[goal]}%</dt>
          <dd className="mt-2 font-display text-2xl tabular-nums">{percent(value)}</dd>
          <dd className="mt-1 flex flex-wrap gap-x-2 text-xs leading-5 text-muted-foreground">{value === null ? t("pending") : <>
            <span>{Number(score.earned.toFixed(2))} / {Number(score.possible.toFixed(2))}</span>
            <span>{t("covered", { count: score.covered, total: attainment.total })}</span>
          </>}</dd>
          <dd className="mt-2 h-1 rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-primary" style={{ width: percent(value ?? 0) }} /></dd>
        </div>;
      })}
    </dl>
    <div className="text-sm leading-6 text-muted-foreground">
      {overall == null && <p className="text-foreground">{t("incomplete")}</p>}
      <p>{t("rule")}</p>
    </div>
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t("group")}>
      {["stage", "chapter", "section", "point", "lab"].map((key) => <button key={key} type="button" aria-pressed={group === key}
        onClick={() => setGroup(key)} className="rounded-md px-3 py-2 text-sm hover:bg-muted aria-pressed:bg-accent aria-pressed:text-primary">{t(key)}</button>)}
    </div>
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-right text-sm whitespace-nowrap tabular-nums">
        <thead className="sticky top-0 bg-muted"><tr>
          <th className="p-2 text-left font-medium">{t(group)}</th>
          {goals.map((goal) => <th key={goal} className="p-2 font-medium">{g(goal)}</th>)}
          <th className="p-2 font-medium">{t("overall")}</th>
        </tr></thead>
        <tbody>{groups.map((row) => {
          const href = links.get(row.key);
          return <tr key={row.key} className="border-b border-border">
            <th scope="row" className="p-2 text-left font-normal">{href ? <Link className="text-primary hover:underline" href={href}>{row.name}</Link> : group === "stage" ? t(row.name) : row.name}</th>
            {row.scores.map((item) => <td key={item.goal} className="p-2" title={`${Number(item.earned.toFixed(2))} / ${Number(item.possible.toFixed(2))}`}>
              {group === "point" && onSelectGoal ? <button type="button" className="min-h-8 min-w-12 rounded-md text-right text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`${row.name} · ${g(item.goal)} · ${percent(percentage(item), t("pending"))} · ${t("followup.title")}`}
                onClick={() => onSelectGoal(row.key, item.goal)}>{percent(percentage(item))}</button> : percent(percentage(item))}
            </td>)}
            <td className="p-2 font-medium">{percent(row.overall, t("pending"))}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!classroom && !!goalEvidence.length && <details className="text-sm leading-6">
      <summary className="cursor-pointer font-medium">{t("evidence")} · {goalEvidence.length}</summary>
      <ol className="mt-3 max-h-80 divide-y divide-border overflow-auto">
        {goalEvidence.map((item) => <li key={`${item.stage}-${item.questionId}`} className="py-3">
          <div className="flex flex-wrap gap-x-3 text-muted-foreground">
            <time dateTime={item.at}>{new Date(item.at).toLocaleDateString(locale)}</time>
            <span>{t(item.stage)} · {g(item.goal)} · {item.pointId.slice(6)}</span>
            <span className="font-medium text-foreground">{item.missing && t("missing")} {Number(item.earned.toFixed(2))} / {Number(item.possible.toFixed(2))}</span>
          </div>
          <p>{item.label}</p>
        </li>)}
      </ol>
    </details>}
  </section>;
}
