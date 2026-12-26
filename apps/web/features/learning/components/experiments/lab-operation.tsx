"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { observeOperation, operations } from "@/features/learning/model/lab-operations";
import { createVirtualLabEngine, type LabSeries } from "@/public/vendor/signal-lab/core.mjs";
import { NativeLabPlot } from "./native-lab-plot";

const format = (v: number | string) => typeof v === "number" ? String(Number(v.toFixed(4))) : v;

export function LabOperationPractice({ taskID }: { taskID: string }) {
  const t = useTranslations("learning.assessment.operations");
  const [active, setActive] = useState("");
  const items = Object.keys(operations).filter((id) => operations[id].task === taskID);
  if (!items.length) return null;
  return <section className="mb-5 border-b border-border pb-4" data-operation-practice>
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="mr-2 text-sm font-medium">{t("practice")}</h3>
      {items.map((id) => <Button key={id} type="button" variant={active === id ? "secondary" : "outline"}
        aria-expanded={active === id} onClick={() => setActive(active === id ? "" : id)}>{t(`${id}.title`)}</Button>)}
    </div>
    {active && <div className="mt-4"><LabOperation key={active} id={active} /></div>}
  </section>;
}

export function LabOperation({ id, onReady }: { id: string; onReady?: () => void }) {
  const t = useTranslations("learning.assessment.operations");
  const { controls, trials, headings, task: taskID } = operations[id];
  const [engine] = useState(() => createVirtualLabEngine());
  const [settings, setSettings] = useState(() => controls.map(([, values]) => values[0]));
  const [recorded, setRecorded] = useState<Record<number, (number | string)[]>>({});
  const count = Object.keys(recorded).length;
  const [cursor, setCursor] = useState<number | null>(null);
  const data = useMemo(() => observeOperation(id, settings), [id, settings]);
  const trial = trials.findIndex((row) => row.every((v, i) => v === settings[i]));
  const label = (key: string) => t.has(key) ? t(key) : key;
  const value = (name: string, v: number) => name === "mirror" ? t(v ? "reversed" : "original")
    : name === "connection" ? t(v ? "parallel" : "series") : format(v);
  function record() {
    setRecorded({ ...recorded, [trial]: data.values });
    if (count+1 === trials.length) onReady?.();
  }
  const plot = {
    ...data, key: id, title: t(`${id}.title`), xUnit: data.unit,
    xLabel: data.unit === "Hz" ? "f / Hz" : data.unit === "n" ? "n" : "t / s",
    yLabel: t(`${id}.axis`),
    series: data.series.map((s, i) => ({ ...s, color: `var(--chart-${i+1})` })),
  };
  return <section data-lab-operation={id} className="min-w-0 space-y-4 border-t border-border pt-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h4 className="font-display text-xl font-normal">{plot.title}</h4>
      <span role="status" className="font-mono text-sm">{t("progress", { count, total: trials.length })}</span>
    </div>
    <p className="text-base leading-7">{t(`${id}.instruction`)}</p>
    <div className="flex flex-wrap items-end gap-x-7 gap-y-4">
      {controls.map(([name, values], i) => <fieldset key={name} className="min-w-0">
        <legend className="mb-2 text-sm">{label(name)}</legend>
        <div className="flex flex-wrap gap-2">{values.map((v) => <Button type="button" key={v}
          data-setting={`${i}:${v}`} variant={settings[i] === v ? "default" : "outline"} aria-pressed={settings[i] === v}
          onClick={() => { setSettings(settings.map((old, index) => index === i ? v : old)); setCursor(null); }}>
          {value(name, v)}
        </Button>)}</div>
      </fieldset>)}
    </div>
    {data.unit === "s⁻¹" ? <ConvergencePlot series={plot.series} title={plot.title} /> :
      <NativeLabPlot plot={plot} engine={engine} taskID={taskID} cursor={cursor ?? data.cursor}
        onCursor={id === "linearError" || id === "reverseSpan" ? undefined : setCursor} />}
    <dl data-operation-values className="grid grid-cols-2 gap-4 md:grid-cols-4" aria-live="polite">
      {headings.map((heading, i) => <div key={heading} className="border-l-2 border-chart-1 pl-3">
        <dt className="text-sm text-muted-foreground">{label(heading)}</dt>
        <dd className="mt-1 font-mono text-lg">{format(data.values[i])}</dd>
      </div>)}
    </dl>
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" data-record-trial disabled={trial < 0 || !!recorded[trial]} onClick={record}>
        {t(recorded[trial] ? "recorded" : "record")}
      </Button>
      {trial < 0 && <span className="text-sm">{t("adjust")}</span>}
    </div>
    <ol className="divide-y divide-border border-y border-border text-sm">
      {trials.map((row, index) => {
        const sample = recorded[index];
        return <li key={row.join("/")} className="flex flex-wrap items-baseline gap-x-5 gap-y-2 py-3">
          <span className="inline-flex items-center gap-2">
            {sample ? <Check className="size-4 text-success" strokeWidth={1.6} aria-label={t("recorded")} /> : <span className="font-mono">{index+1}</span>}
            {row.map((v, i) => {
              const name = controls[i][0];
              return name === "mirror" || name === "connection" ? value(name, v) : `${label(name)} = ${v}`;
            }).join(" · ")}
          </span>
          {sample && <span className="flex flex-wrap gap-x-4 gap-y-1 font-mono">{sample.map((v, i) => <span key={headings[i]}>{label(headings[i])} {format(v)}</span>)}</span>}
        </li>;
      })}
    </ol>
  </section>;
}

function ConvergencePlot({ series, title }: { series: LabSeries[]; title: string }) {
  const x = (v: number) => 210+v*40;
  const rows = series.map(({ label, color, points }) => ({ name: label, from: points[0][0], to: points[1][0], color }));
  const bottom = rows.length*42 + 30;
  return <svg className="mx-auto w-full max-w-xl text-muted-foreground" role="img" aria-label={title} viewBox={`0 0 400 ${bottom+45}`}>
    <g fontFamily="var(--font-mono)" fontSize="14" fill="currentColor">
      {[-4,-3,-2,-1,0,1,2,3,4].map((v) => <g key={v}>
        <path d={`M${x(v)} 10V${bottom}`} stroke={v === 0 ? "var(--foreground)" : "var(--border)"} strokeDasharray="2 4" />
        <text x={x(v)} y={bottom+19} textAnchor="middle">{v}</text>
      </g>)}
      {rows.map(({ name, from, to, color }, i) => <g key={name} transform={`translate(0 ${32+i*42})`}>
        <text x="40" y="5" textAnchor="end">{name}</text>
        {from < to ? <g stroke={color}>
          <path d={`M${x(from)} 0H${x(to)}`} strokeWidth="3" />
          {[from, to].map((v) => Math.abs(v) === 4
            ? <path key={v} d={`M${x(v)-2*v} -5L${x(v)} 0l${-2*v} 5`} fill="none" strokeWidth="2" />
            : <circle key={v} cx={x(v)} r="5" strokeWidth="2" fill="var(--card)" />)}
        </g> : <text x="210" y="5" textAnchor="middle">∅</text>}
      </g>)}
      <text x="370" y={bottom+40} textAnchor="end">σ / s⁻¹</text>
    </g>
  </svg>;
}
