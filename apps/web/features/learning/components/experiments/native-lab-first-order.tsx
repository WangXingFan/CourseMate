"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { LabScene, VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import { NativeLabParameter } from "./native-lab-parameter";
import { NativeLabPlot } from "./native-lab-plot";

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
  const matched = scene.answerFeedback?.every((item) => item.status === "correct");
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
          yRange={matched ? [-0.08 * peak, 1.08 * peak] : undefined} yTicks={matched ? ticks : undefined} />
      </figure>)}
    </div>
  </section>;
}
