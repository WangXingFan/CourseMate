"use client";

import { useTranslations } from "next-intl";
import { MathFormula } from "@/features/learning/components/shared/math-formula";

export function NativeLabSamplingGuide({ reading = false }: { reading?: boolean }) {
  const t = useTranslations("learning.virtualLab.flow.tasks.L2-4.filterGuide");
  return <section className="space-y-3 border-y border-border py-4 text-base leading-7" data-sampling-guide={reading ? "reading" : "prediction"}>
    <h3 className="font-display text-xl font-normal">{t(reading ? "readingTitle" : "predictionTitle")}</h3>
    {reading ? <>
      <ol className="list-decimal space-y-2 pl-5">
        <li>{t("readMaximum")}</li>
        <li>{t("readMinimum")}</li>
        <li>{t("readAmplitude")}</li>
      </ol>
      <div className="overflow-x-auto border-l-2 border-seal pl-4"><MathFormula>{String.raw`A_{\mathrm{alias}}\approx\frac{y_{\max}-y_{\min}}{2}`}</MathFormula></div>
      <p>{t("scale")}</p>
      <p>{t("sound")}</p>
    </> : <>
      <p className="border-l-2 border-primary pl-4 font-medium">{t("target")}</p>
      <p>{t("symbols")}</p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>{t("calculate")}</li>
        <li>{t("predict")}</li>
      </ol>
    </>}
  </section>;
}
