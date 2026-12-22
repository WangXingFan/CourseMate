"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { MathFormula } from "@/features/learning/components/shared/math-formula";
import { PoleZeroPlot } from "@/features/learning/components/shared/pole-zero-plot";
import { firstOrderPlotAnswers, laplacePlotAnswers } from "@/features/learning/model/lab-paper-answers";
import { LAB_PREDICTION_FORMULAS, labAnswerFormulas } from "@/features/learning/model/virtual-lab-presentation";
import { createVirtualLabEngine, type VirtualLabEngine } from "@/public/vendor/signal-lab/core.mjs";
import { NativeLabFirstOrder } from "./native-lab-first-order";
import { NotchFrequencyButtons } from "./native-lab-notch-guide";
import { NativeLabPlot } from "./native-lab-plot";

type CheckpointProps = { engine: VirtualLabEngine; first: boolean; answers: Record<string, string> };

export function LaplaceCheckpointWorkbench({ taskID, checkpoint, answers }: {
  taskID: string; checkpoint: string; answers: Record<string, string>;
}) {
  const t = useTranslations("learning.assessment");
  const [engine] = useState(() => createVirtualLabEngine());
  const first = checkpoint === "O1";
  return <section aria-label={t("workbench")} data-assessment-workbench={checkpoint} className="min-w-0 space-y-4 border-y border-border py-4">
    <p className="border-l-2 border-primary pl-4 text-base leading-7">{t(`laplace.${taskID}.${checkpoint}Guide`)}</p>
    {taskID === "L3-3" && <div className="overflow-x-auto"><MathFormula>{LAB_PREDICTION_FORMULAS[taskID][0]}</MathFormula></div>}
    {taskID === "L3-1" ? <Transform engine={engine} first={first} answers={answers} />
      : taskID === "L3-2" ? <FirstOrder engine={engine} first={first} answers={answers} />
      : <Notch engine={engine} first={first} />}
  </section>;
}

function Transform({ engine, first, answers }: CheckpointProps) {
  const t = useTranslations("learning.virtualLab.flow");
  const [cursor, setCursor] = useState<number | null>(null);
  const params = { ...engine.defaults("L3-1"), ...(first ? { mode: "exp", A: 1, a: 1 } : { mode: "delayed", A: 3, start: 1, T: 2 }) };
  const scene = engine.scene("L3-1", params, laplacePlotAnswers(answers));
  const plot = scene.plots[0];
  return <>
    <div className="overflow-x-auto"><MathFormula>{labAnswerFormulas("L3-1", params)[0]}</MathFormula></div>
    <NativeLabPlot engine={engine} taskID="L3-1" plot={plot} cursor={cursor} onCursor={setCursor} />
    {plot.series.length === 1 && <p className="text-sm leading-6">{t(scene.answerFeedback?.some((item) => item.status === "missing") ? "tasks.L3-1.fillToCompare" : "tasks.L3-1.outOfRange")}</p>}
  </>;
}

function FirstOrder({ engine, first, answers }: CheckpointProps) {
  const [initial, setInitial] = useState(first ? "0" : "0.5");
  const [cursor, setCursor] = useState<number | null>(null);
  const params = { initial, measureTime: first ? cursor ?? 0 : 1 };
  const scene = engine.scene("L3-2", params, firstOrderPlotAnswers(answers, initial));
  return <>
    {!first && <div className="flex gap-3">
      {["0.5", "2"].map((value) => <Button key={value} type="button" variant={initial === value ? "default" : "outline"} aria-pressed={initial === value} onClick={() => setInitial(value)}>y₀ = {value}</Button>)}
    </div>}
    <NativeLabFirstOrder engine={engine} scene={scene} cursor={cursor} findTime={first} onMeasure={(time) => { setCursor(time); return true; }} />
  </>;
}

function Notch({ engine, first }: Omit<CheckpointProps, "answers">) {
  const t = useTranslations("learning.virtualLab.flow");
  const [alpha, setAlpha] = useState(first ? 5 : 10);
  const [frequency, setFrequency] = useState<number | null>(null);
  const scene = useMemo(() => engine.scene("L3-3", { ...engine.defaults("L3-3"), center: 50, alpha }), [engine, alpha]);
  const [waveform, response] = scene.plots;
  if (first && scene.poles) return <>
    <div className="flex flex-wrap gap-3">
      {[5, 60, -10].map((value) => <Button key={value} type="button" variant={alpha === value ? "default" : "outline"} aria-pressed={alpha === value} onClick={() => setAlpha(value)}>α = {value}</Button>)}
    </div>
    <div className="mx-auto max-w-2xl" data-assessment-poles>
      <PoleZeroPlot poles={scene.poles} zeros={scene.zeros} roc={{ kind: "right", boundary: -alpha }}
        xDomain={[-85, 25]} yDomain={[-400, 400]} frequencyAxis />
    </div>
  </>;
  return <>
    <figure>
      <figcaption className="mb-2 text-sm">{t("tasks.L3-3.mainPlotTitle")}</figcaption>
      <NativeLabPlot engine={engine} taskID="L3-3" plot={waveform} />
    </figure>
    <figure>
      <figcaption className="mb-2 text-sm">{t("tasks.L3-3.frequencyPlotTitle")}</figcaption>
      <NativeLabPlot engine={engine} taskID="L3-3" plot={response} cursor={frequency} onCursor={setFrequency} />
      <NotchFrequencyButtons onLocate={setFrequency} />
    </figure>
  </>;
}
