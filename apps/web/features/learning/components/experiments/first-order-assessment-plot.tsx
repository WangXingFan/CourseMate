"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createVirtualLabEngine, type LabPlot } from "@/public/vendor/signal-lab/core.mjs";
import type { LabPaperResponse } from "@/shared/api/lab-assessments";
import { NativeLabPlot } from "./native-lab-plot";

export function FirstOrderAssessmentPlot({ points, findTime }: { points: LabPaperResponse["reference"]; findTime: boolean }) {
  const t = useTranslations("learning.assessment.laplace.L3-2");
  const [engine] = useState(() => createVirtualLabEngine());
  const [time, setTime] = useState(0);
  const end = points[points.length - 1].x;
  const title = t(findTime ? "zeroState" : "total");
  const plot: LabPlot = {
    key: findTime ? "t90" : "y1", title, range: [0, end],
    yLabel: findTime ? t("percent") : "y(t)",
    series: [{ label: title, points: points.map(({ x, y }) => [x, y]), color: "var(--chart-1)" }],
  };
  if (findTime) {
    plot.series.push({ label: t("target"), points: [[0, 90], [end, 90]], dash: "7 4", color: "var(--chart-2)" });
  }
  const nudge = (step: number) => setTime(Number((time + step).toFixed(2)));
  return <figure className="max-w-xl space-y-3" data-first-order-assessment={plot.key}>
    <figcaption className="border-l-2 border-primary pl-4 text-base leading-7">{t(findTime ? "timeGuide" : "valueGuide")}</figcaption>
    <NativeLabPlot compact engine={engine} taskID="L3-2" plot={plot} cursor={time} onCursor={setTime}
      yRange={findTime ? [-5, 105] : undefined} yTicks={findTime ? [0, 25, 50, 75, 90, 100] : undefined} />
    <div className="flex items-center gap-3">
      <Button type="button" variant="outline" disabled={time <= 0} onClick={() => nudge(-0.01)}>−0.01 s</Button>
      <input type="range" aria-label={t("cursor")} aria-valuetext={`${time.toFixed(2)} s`} min={0} max={end} step={0.01}
        value={time} onChange={(event) => setTime(Number(event.target.value))} className="h-9 min-w-0 flex-1 cursor-pointer accent-primary" />
      <Button type="button" variant="outline" disabled={time >= end} onClick={() => nudge(0.01)}>+0.01 s</Button>
    </div>
  </figure>;
}
