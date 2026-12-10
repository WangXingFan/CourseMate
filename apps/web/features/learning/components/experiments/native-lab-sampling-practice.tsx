"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MathFormula } from "@/features/learning/components/shared/math-formula";

export function NativeLabSamplingPractice() {
  const t = useTranslations("learning.virtualLab.flow.tasks.L2-4.filterGuide.practice");
  const [aliasAnswer, setAliasAnswer] = useState("");
  const [amplitudeAnswer, setAmplitudeAnswer] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const aliasCorrect = Math.abs(Number(aliasAnswer) - 7) < 0.01;
  const amplitudeCorrect = Math.abs(Number(amplitudeAnswer) - 1 / Math.sqrt(257)) < 0.0005;

  return <section className="space-y-5 border-y border-border py-5" data-sampling-practice>
    <h3 className="font-display text-xl font-normal">{t("title")}</h3>
    <section className="space-y-3">
      <h4 className="text-base font-medium">{t("aliasTitle")}</h4>
      <p className="text-base leading-7">{t("aliasPrompt")}</p>
      <div className="overflow-x-auto border-l-2 border-seal pl-4"><MathFormula>{String.raw`r=f_0\bmod f_s,\quad f_{\mathrm{alias}}=\min(r,f_s-r)`}</MathFormula></div>
      <label htmlFor="sampling-alias-answer" className="block text-sm">{t("aliasAnswerLabel")}</label>
      <div className="flex max-w-xl gap-3">
        <input id="sampling-alias-answer" type="number" inputMode="decimal" value={aliasAnswer} onChange={(event) => { setAliasAnswer(event.target.value); setChecked((current) => ({ ...current, alias: false })); }} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        <Button type="button" variant="outline" disabled={!aliasAnswer.trim()} onClick={() => setChecked((current) => ({ ...current, alias: true }))}>{t("check")}</Button>
      </div>
      {checked.alias && <p role="status" className="text-sm leading-6">{t(aliasCorrect ? "aliasCorrect" : "aliasReview")}</p>}
    </section>
    <section className="space-y-3">
      <h4 className="text-base font-medium">{t("amplitudeTitle")}</h4>
      <p className="text-base leading-7">{t("amplitudePrompt")}</p>
      <div className="overflow-x-auto border-l-2 border-seal pl-4"><MathFormula>{String.raw`A_{\mathrm{out}}=\frac{1}{\sqrt{1+(f/f_c)^{2n}}}`}</MathFormula></div>
      <label htmlFor="sampling-amplitude-answer" className="block text-sm">{t("amplitudeAnswerLabel")}</label>
      <div className="flex max-w-xl gap-3">
        <input id="sampling-amplitude-answer" type="number" inputMode="decimal" value={amplitudeAnswer} onChange={(event) => { setAmplitudeAnswer(event.target.value); setChecked((current) => ({ ...current, amplitude: false })); }} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
        <Button type="button" variant="outline" disabled={!amplitudeAnswer.trim()} onClick={() => setChecked((current) => ({ ...current, amplitude: true }))}>{t("check")}</Button>
      </div>
      {checked.amplitude && <p role="status" className="text-sm leading-6">{t(amplitudeCorrect ? "amplitudeCorrect" : "amplitudeReview")}</p>}
    </section>
  </section>;
}
