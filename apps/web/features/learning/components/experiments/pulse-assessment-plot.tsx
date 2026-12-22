"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createVirtualLabEngine, type LabPlot } from "@/public/vendor/signal-lab/core.mjs";
import type { LabPaperResponse } from "@/shared/api/lab-assessments";
import { NativeLabPlot } from "./native-lab-plot";

export function PulseAssessmentPlot({ points, target, field }: { points: LabPaperResponse["reference"]; target: number; field: string }) {
  const t = useTranslations("learning.assessment.pulse");
  const [engine] = useState(() => createVirtualLabEngine());
  const [width, setWidth] = useState(0);
  const end = points[points.length - 1].x;
  const curve: LabPlot["series"][number] = { label: t("peak"), points: points.map(({ x, y }) => [x, y]), color: "var(--chart-1)" };
  const peak = engine.plot.read(curve, width);
  const plot: LabPlot = {
    key: "pulse-width", title: t("title"), range: [0, end], xLabel: t("width"), yLabel: t("peak"),
    series: [
      curve,
      { label: t("threshold", { target }), points: [[0, target], [end, target]], color: "var(--chart-2)", dash: "7 4" },
    ],
  };
  const nudge = (step: number) => setWidth(Number((width + step).toFixed(2)));
  return <figure className="max-w-xl space-y-3" data-pulse-assessment={field}>
    <figcaption className="space-y-2 border-l-2 border-primary pl-4 text-base leading-7">
      <p>{t("definition")}</p><p>{t(field === "peak" ? "peakGuide" : field)}</p>
    </figcaption>
    <NativeLabPlot compact engine={engine} taskID="L3-4" plot={plot} cursor={width} onCursor={(value) => setWidth(Number(value.toFixed(2)))}
      yRange={[-0.05, 1.05]} yTicks={[0, 0.25, 0.5, 0.75, 1]} />
    <div className="flex items-center gap-3">
      <Button type="button" variant="outline" disabled={width <= 0} onClick={() => nudge(-0.01)}>−0.01 s</Button>
      <input type="range" min={0} max={end} step={0.01} value={width} aria-label={t("width")} aria-valuetext={`${width.toFixed(2)} s`}
        onChange={(event) => setWidth(Number(event.target.value))} className="h-9 min-w-0 flex-1 cursor-pointer accent-primary" />
      <Button type="button" variant="outline" disabled={width >= end} onClick={() => nudge(0.01)}>+0.01 s</Button>
    </div>
    <p className="text-base leading-7" role="status" data-pulse-threshold-status>{t(peak !== null && peak >= target ? "passes" : "fails")}</p>
  </figure>;
}
