import type { GoalArchiveResponse } from "@deeix/api-contract";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { archiveScope, comparePoint, percentagePointChange, scopeDifferences } from "../model/goal-archives";
import { goals, percentage } from "../model/goal-scores";
import { useMasteryPeriodLabel } from "./shared/mastery-period-filter";

const percent = (value?: number | null) => value == null ? "—" : `${Number(value.toFixed(2))}%`;

export function ArchiveComparison({ before, after }: { before: GoalArchiveResponse; after: GoalArchiveResponse }) {
  const t = useTranslations("learning.archives");
  const a = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  const left = useMemo(() => archiveScope(before), [before]);
  const right = useMemo(() => archiveScope(after), [after]);
  const options = new Map([...left.assessed, ...right.assessed]);
  const shared = [...left.assessed.keys()].filter((key) => right.assessed.has(key));
  const [number, setNumber] = useState(shared[0] ?? [...options.keys()][0]);
  const result = comparePoint(left, right, number);
  const { before: first, after: last, pairedBefore, pairedAfter, paired } = result;
  const weightsChanged = goals.some((goal) => before.report.weights[goal] !== after.report.weights[goal]);
  const rulesChanged = before.header.rules !== after.header.rules;
  const selected = options.get(number);
  const pointStats = [
    [t("graded"), first.graded, last.graded],
    [t("unsubmitted"), first.misses, last.misses],
    [t("unrated"), first.noRecord, last.noRecord],
    [t("questions"), first.questions.size, last.questions.size],
  ] as const;
  const measures = [
    [t("whole"), first.point?.average, last.point?.average],
    [t("paired"), pairedBefore, pairedAfter],
    ...goals.map((goal) => [g(goal), first.point?.[goal], last.point?.[goal]] as const),
  ] as const;
  const overall = [
    [a("overall"), before.report.attainment.overall, after.report.attainment.overall],
    ...goals.map((goal, i) => [g(goal), percentage(before.report.attainment.scores[i]), percentage(after.report.attainment.scores[i])] as const),
  ] as const;
  const changes = (rows: readonly (readonly [string, number | null | undefined, number | null | undefined])[]) =>
    <table><thead><tr><th>{t("measure")}</th><th>{t("left")}</th><th>{t("right")}</th><th>{t("delta")}</th></tr></thead>
      <tbody>{rows.map(([name, x, y]) => <tr key={name}>
        <td>{name}</td><td>{percent(x)}</td><td>{percent(y)}</td><td>{percentagePointChange(x, y)}</td>
      </tr>)}</tbody>
    </table>;

  return <>
    <h1>{t("compareTitle")}</h1>
    <div className="archive-pair">
      <ArchiveBasis item={before} label={t("left")} />
      <ArchiveBasis item={after} label={t("right")} />
    </div>
    <p className="rule">{t("direction")}</p>
    <h2><span>01</span>{t("pointTitle")}</h2>
    <label data-report-toolbar className="mb-4 flex flex-wrap items-center gap-2">
      {a("point")}
      <select className="h-9 min-w-0 max-w-full rounded-md border border-input bg-card px-2 text-sm" value={number} onChange={(e) => setNumber(e.target.value)}>
        {[...options].map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
    <h3>{selected}</h3>
    {first.point && last.point && first.point.title !== last.point.title && <p>{t("previousTitle", { title: first.point.title })}</p>}
    <dl>
      <div><dt>{t("pairedCount")}</dt><dd>{paired}</dd></div>
      <div><dt>{t("leftOnly")}</dt><dd>{first.submissions.size - paired}</dd></div>
      <div><dt>{t("rightOnly")}</dt><dd>{last.submissions.size - paired}</dd></div>
      <div><dt>{t("sharedQuestions")}</dt><dd>{result.sharedQuestions}</dd></div>
    </dl>
    {changes(measures)}
    {(!first.graded || !last.graded) && <p className="rule">{t("oneSide")}</p>}
    <p className="rule">{t("pairRule")}</p>
    {!paired && <p>{t("noPairs")}</p>}
    <table><thead><tr><th>{t("scope")}</th><th>{t("left")}</th><th>{t("right")}</th></tr></thead>
      <tbody>{pointStats.map(([label, v1, v2]) => <tr key={label}><td>{label}</td><td>{v1}</td><td>{v2}</td></tr>)}</tbody>
    </table>
    <details>
      <summary>{t("pairList", { count: paired })}</summary>
      <table><thead><tr><th>{a("name")} · {a("user")}</th><th>{t("left")}</th><th>{t("right")}</th><th>{t("delta")}</th></tr></thead>
        <tbody>{before.roster.map((student) => {
          const x = first.submissions.get(student.id);
          const y = last.submissions.get(student.id);
          return x == null || y == null ? null : <tr key={student.id}><td>{student.name} · {student.username}</td>
            <td>{percent(x)}</td><td>{percent(y)}</td><td>{percentagePointChange(x, y)}</td></tr>;
        })}</tbody>
      </table>
    </details>
    <details>
      <summary>{t("questionList")}</summary>
      <p>{t("left")} · {[...first.questions].join("、") || "—"}</p>
      <p>{t("right")} · {[...last.questions].join("、") || "—"}</p>
    </details>
    <h2><span>02</span>{t("course")}</h2>
    {changes(overall)}
    <p className="rule">{t("weightNote")}</p>
    <h2><span>03</span>{t("basis")}</h2>
    <p>{t("scopeSummary", { shared: shared.length, left: left.assessed.size, right: right.assessed.size })}</p>
    <p>{t(weightsChanged ? "weightsDiffer" : "weightsSame")} · {t(rulesChanged ? "rulesDiffer" : "rulesSame")}</p>
    <p className="rule">{t("differenceRule")}</p>
    <Differences label={t("left")} differences={scopeDifferences(left, right)} />
    <Differences label={t("right")} differences={scopeDifferences(right, left)} />
  </>;
}

function ArchiveBasis({ item, label }: { item: GoalArchiveResponse; label: string }) {
  const t = useTranslations("learning.archives");
  const g = useTranslations("learning.goals");
  const locale = useLocale();
  const { header, report } = item;
  const period = useMasteryPeriodLabel(header);
  return <section>
    <h3>{label} · {header.classroomName}</h3>
    <p>{header.term} · {header.title}</p>
    <p>{period} · {t("rosterCount", { count: header.roster })}</p>
    <p>{goals.map((goal) => `${g(goal)} ${report.weights[goal]}%`).join("　")}</p>
    <p>{t("versions", { rules: header.rules, version: report.weights.version })}</p>
    <p>{t("created", { date: new Date(header.createdAt).toLocaleString(locale) })}</p>
  </section>;
}

function Differences({ label, differences }: { label: string; differences: ReturnType<typeof scopeDifferences> }) {
  const t = useTranslations("learning.archives");
  const a = useTranslations("learning.attainment");
  const g = useTranslations("learning.goals");
  return <details>
    <summary>{t("only", { side: label, points: differences.points.length, items: differences.items.length })}</summary>
    <div className="entries">
      {differences.points.length > 0 && <p>{differences.points.join("、")}</p>}
      {differences.items.map(({ key, item }) => <div key={key} className="entry">
        <strong>{item.pointId.slice(6)} · {a(item.stage)} · {g(item.goal)} · {item.questionId}</strong>
        {a("possible")} {item.possible}
        <p>{item.label}</p>
      </div>)}
    </div>
  </details>;
}
