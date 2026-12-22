"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MathFormula } from "@/features/learning/components/shared/math-formula";
import type { LabPlot, LabScene, VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import { NativeLabParameter } from "./native-lab-parameter";
import { NativeLabPlot } from "./native-lab-plot";

export function NativeLabFirstOrderGuide({ initial }: { initial: number }) {
  const t = useTranslations("learning.virtualLab.flow.tasks.L3-2.guide");
  const numerator = initial === 0 ? "1" : `1+${initial}s`;
  const steps = [
    {
      title: t("transform"),
      hint: t("transformHint"),
      formulas: [
        String.raw`(s+1)Y=X\Rightarrow H(s)=\frac{Y}{X}=\frac{1}{s+1}`,
        String.raw`X(s)=\int_0^\infty e^{-st}\,dt=\left[-\frac{e^{-st}}{s}\right]_0^\infty`,
        String.raw`X(s)=0-\left(-\frac{1}{s}\right)=\frac{1}{s},\; \operatorname{Re}(s)>0`,
      ],
    },
    {
      title: t("initial"),
      hint: t("initialHint", { initial }),
      formulas: [
        "(sY-y_0)+Y=X(s)",
        "(s+1)Y=X(s)+y_0",
        String.raw`Y(s)=\frac{1/s+${initial}}{s+1}=\frac{${numerator}}{s(s+1)}`,
      ],
    },
    {
      title: t("fractions"),
      hint: t("fractionsHint"),
      formulas: [
        String.raw`\frac{C}{s}+\frac{D}{s+1}=\frac{C(s+1)+Ds}{s(s+1)}`,
        `C+(C+D)s=${numerator}`,
      ],
    },
  ];
  return <details className="col-span-full min-w-0 border-y border-border" data-first-order-guide>
    <summary className="cursor-pointer py-3 text-base font-medium text-primary">{t("title")}</summary>
    <ol className="divide-y divide-border">
      {steps.map(({ title, hint, formulas }, index) => (
        <li key={title} className="grid min-w-0 gap-3 py-4 lg:grid-cols-2 lg:gap-8">
          <div className="space-y-2">
            <h3 className="text-base font-medium"><span className="mr-3 font-mono text-primary">0{index + 1}</span>{title}</h3>
            <p className="text-base leading-7">{hint}</p>
          </div>
          <div className="min-w-0 space-y-3 overflow-x-auto border-l-2 border-primary/30 py-1 pl-3">
            {formulas.map((formula) => <div key={formula}><MathFormula>{formula}</MathFormula></div>)}
          </div>
        </li>
      ))}
    </ol>
  </details>;
}

export function NativeLabFirstOrder({ engine, scene, cursor, findTime, onMeasure }: {
  engine: VirtualLabEngine;
  scene: LabScene;
  cursor: number | null;
  findTime: boolean;
  onMeasure: (time: number) => boolean;
}) {
  const t = useTranslations("learning.virtualLab.flow.tasks.L3-2");
  const time = Number(scene.readings.measureTime);
  const timeControl = engine.tasks["L3-2"].params.find((spec) => spec.key === "measureTime");
  const useReferenceScale = scene.plots[0].series.length === 1 || scene.answerFeedback?.every((item) => item.status === "correct");
  const peak = Math.max(1, Number(scene.readings.initial));
  const ticks = findTime && peak === 1 ? [0, 0.3, 0.6, 0.9, 1] : [0, peak / 4, peak / 2, peak * 0.75, peak];
  return <section className="space-y-4" data-first-order>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-xl text-base leading-7">{findTime ? t("findTime") : t("readResponse", { time })}</p>
      {findTime && timeControl
        ? <div className="w-full max-w-xs"><NativeLabParameter taskID="L3-2" spec={timeControl} value={time} onChange={(value) => onMeasure(Number(value))} /></div>
        : <Button type="button" variant="outline" data-action="locate-response" onClick={() => onMeasure(time)}>{t("locate", { time })}</Button>}
    </div>
    <div className="grid gap-5 lg:grid-cols-2">
      {scene.plots.map((plot) => <figure key={plot.key} className="min-w-0">
        <figcaption className="mb-2 text-sm font-medium">{t(plot.key === "main" ? "total" : "components")}</figcaption>
        <NativeLabPlot compact engine={engine} taskID="L3-2" plot={plot} cursor={cursor} onCursor={onMeasure}
          yRange={useReferenceScale ? [-0.08 * peak, 1.08 * peak] : undefined} yTicks={useReferenceScale ? ticks : undefined} />
      </figure>)}
    </div>
  </section>;
}

export function NativeLabFirstOrderSummary({ engine }: { engine: VirtualLabEngine }) {
  const t = useTranslations("learning.virtualLab.flow.tasks.L3-2");
  const cases = [
    { initial: "0", label: t("summaryZero"), color: "#3276cf" },
    { initial: "0.5", label: t("summaryHalf"), color: "#e47716" },
    { initial: "2", label: t("summaryTwo"), color: "#119782" },
  ];
  const curves = cases.map(({ initial, label, color }) => {
    const scene = engine.scene("L3-2", { ...engine.defaults("L3-2"), initial, measureTime: 1 });
    return { label, color, points: scene.plots[0].series[0].points };
  });
  const points: [number, number][] = [];
  for (const [time] of curves[0].points) points.push([time, 1]);
  const plot: LabPlot = {
    key: "initial-comparison",
    title: t("summaryTitle"),
    range: [0, 5],
    series: [...curves, { label: t("summarySteady"), color: "#7f8794", dash: "5 5", points }],
  };
  return <section className="space-y-3 border-t border-border pt-5" data-first-order-summary>
    <div>
      <h3 className="font-display text-xl font-normal">{t("summaryTitle")}</h3>
      <p className="text-base leading-7">{t("summaryGuide")}</p>
    </div>
    <NativeLabPlot engine={engine} taskID="L3-2" plot={plot} yRange={[-0.1, 2.1]} yTicks={[0, 0.5, 1, 1.5, 2]} />
  </section>;
}
