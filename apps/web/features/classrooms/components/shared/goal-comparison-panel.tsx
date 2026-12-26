"use client";

import { useLocale, useTranslations } from "next-intl";
import type { GoalComparison } from "@deeix/api-contract";
import { percent } from "@/features/learning";

export function GoalComparisonPanel({ comparison, closed }: { comparison: GoalComparison; closed: boolean }) {
  const t = useTranslations("classrooms.activities.goalComparison");
  const g = useTranslations("learning.goals");
  const period = useTranslations("learning.mastery.period");
  const locale = useLocale();
  const { paired, beforeRate, afterRate, beforeOnly, afterOnly, neither } = comparison;
  const change = Number((afterRate - beforeRate).toFixed(1));
  const counts = [
    ["submitted", paired + afterOnly], ["paired", paired], ["beforeOnly", beforeOnly], ["afterOnly", afterOnly], ["neither", neither],
  ] as const;
  const start = comparison.startAt && new Date(comparison.startAt).toLocaleDateString(locale);
  const end = new Date(Date.parse(comparison.endAt) - 1).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
  return <section aria-label={t("title")} className="space-y-4 border-y border-border py-4 text-sm">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-display text-xl">{t("title")}</h3>
      {!closed && <span role="status" className="text-primary">{t("provisional")}</span>}
    </div>
    <div className="space-y-1">
      <p className="font-medium">{comparison.title} · {g(comparison.goal)}</p>
      <p className="text-muted-foreground">{t("baseline", { range: start ? period("range", { start, end }) : period("until", { end }) })}</p>
    </div>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {counts.map(([label, count]) => <div key={label}>
        <dt className="text-muted-foreground">{t(label)}</dt>
        <dd className="font-mono text-xl tabular-nums">{count}</dd>
      </div>)}
    </dl>
    <dl className="grid grid-cols-2 gap-3 border-l-2 border-primary bg-muted/40 px-3 py-2 sm:grid-cols-3">
      <div><dt>{t("before")}</dt><dd className="font-mono text-xl">{paired ? percent(beforeRate) : "—"}</dd></div>
      <div><dt>{t("after")}</dt><dd className="font-mono text-xl">{paired ? percent(afterRate) : "—"}</dd></div>
      <div className="col-span-2 sm:col-span-1"><dt>{t("change")}</dt>
        <dd className="font-mono text-xl">{paired ? `${change > 0 ? "+" : ""}${change}` : "—"}</dd>
      </div>
    </dl>
    <p className="leading-6 text-muted-foreground">{t(paired ? "method" : "noPairs")}</p>
  </section>;
}
